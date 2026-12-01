import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
process.chdir(repoRoot);

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const argv = new Set(process.argv.slice(2));
const forceRebuild = argv.has('--rebuild');
const checkOnly = argv.has('--check-only');
const noOpenBrowser = argv.has('--no-open') || process.env.NO_OPEN_BROWSER === '1';
const noClipboard = argv.has('--no-clipboard') || process.env.NO_CLIPBOARD === '1';
const isInteractive = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !checkOnly;

function checkNodeVersion() {
  const [majorStr, minorStr] = process.versions.node.split('.');
  const major = Number(majorStr);
  const minor = Number(minorStr);
  if (major < 22 || (major === 22 && minor < 5)) {
    console.error(
      `[错误] 当前 Node.js 版本为 v${process.versions.node}，需要 Node.js v22.5+ (内置 node:sqlite)。`,
    );
    console.error('请前往 https://nodejs.org/ 安装最新 LTS 版本后重试。');
    process.exit(1);
  }
}

function askLine(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function commandExists(cmd) {
  const res = spawnSync(isWin ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return res.status === 0 && Boolean(res.stdout.trim());
}

function findTailscaleBinary() {
  const candidates = isMac
    ? [
        '/Applications/Tailscale.app/Contents/MacOS/Tailscale',
        '/opt/homebrew/bin/tailscale',
        '/usr/local/bin/tailscale',
      ]
    : isWin
      ? [
          'C:\\Program Files\\Tailscale\\tailscale.exe',
          'C:\\Program Files (x86)\\Tailscale\\tailscale.exe',
        ]
      : ['/usr/bin/tailscale', '/usr/local/bin/tailscale'];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  const whichRes = spawnSync(isWin ? 'where' : 'which', ['tailscale'], { encoding: 'utf8' });
  if (whichRes.status === 0) {
    const first = whichRes.stdout.trim().split(/\r?\n/)[0];
    if (first && fs.existsSync(first)) return first;
  }
  return null;
}

function isTailscaleCgnatIp(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const first = Number(parts[0]);
  const second = Number(parts[1]);
  return first === 100 && second >= 64 && second <= 127;
}

function isPrivateLanIp(ip) {
  if (ip.startsWith('192.168.') || ip.startsWith('10.')) return true;
  const parts = ip.split('.');
  if (parts.length !== 4) return false;
  const first = Number(parts[0]);
  const second = Number(parts[1]);
  return first === 172 && second >= 16 && second <= 31;
}

function scanNetworkIps() {
  const ifaces = os.networkInterfaces();
  const tailscaleIps = [];
  const radminIps = [];
  const lanIps = [];

  for (const [ifName, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    if (/docker|br-|veth|wsl|vmnet|vboxnet/i.test(ifName)) continue;

    for (const addr of entries) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      const ip = addr.address;
      if (ip.startsWith('169.254.')) continue;

      if (isTailscaleCgnatIp(ip) || /tailscale/i.test(ifName)) {
        tailscaleIps.push(ip);
      } else if (ip.startsWith('26.') || /radmin/i.test(ifName)) {
        radminIps.push(ip);
      } else if (isPrivateLanIp(ip)) {
        lanIps.push(ip);
      }
    }
  }

  lanIps.sort((a, b) => {
    const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
    return rank(a) - rank(b);
  });

  return { tailscaleIps, radminIps, lanIps };
}

function inspectTailscale() {
  const bin = findTailscaleBinary();
  const { tailscaleIps } = scanNetworkIps();
  const result = {
    installed: Boolean(bin),
    bin,
    backendState: 'NotInstalled',
    selfIp: tailscaleIps[0] ?? null,
    dnsName: null,
    hostName: os.hostname(),
    peers: [],
  };

  if (!bin) {
    if (result.selfIp) {
      result.backendState = 'Running';
    }
    return result;
  }

  try {
    const raw = execFileSync(bin, ['status', '--json'], {
      encoding: 'utf8',
      timeout: 3500,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const parsed = JSON.parse(raw);
    result.backendState = parsed.BackendState ?? 'Unknown';
    const selfIps = Array.isArray(parsed.Self?.TailscaleIPs) ? parsed.Self.TailscaleIPs : [];
    const ipv4 = selfIps.find((ip) => typeof ip === 'string' && !ip.includes(':'));
    if (ipv4) result.selfIp = ipv4;
    if (typeof parsed.Self?.DNSName === 'string' && parsed.Self.DNSName) {
      result.dnsName = parsed.Self.DNSName.replace(/\.$/, '');
    }
    if (typeof parsed.Self?.HostName === 'string' && parsed.Self.HostName) {
      result.hostName = parsed.Self.HostName;
    }

    const peerMap = parsed.Peer ?? {};
    result.peers = Object.values(peerMap)
      .map((peer) => {
        const ips = Array.isArray(peer?.TailscaleIPs) ? peer.TailscaleIPs : [];
        const peerIpv4 = ips.find((ip) => typeof ip === 'string' && !ip.includes(':')) ?? '-';
        return {
          hostName: String(peer?.HostName ?? 'unknown'),
          os: String(peer?.OS ?? ''),
          ip: peerIpv4,
          online: Boolean(peer?.Online),
        };
      })
      .sort((a, b) => Number(b.online) - Number(a.online));
  } catch {
    result.backendState = result.selfIp ? 'Running' : 'StoppedOrNotLoggedIn';
  }

  return result;
}

async function guideTailscaleSetup() {
  let ts = inspectTailscale();

  if (!ts.installed && !ts.selfIp) {
    console.log('\n[Tailscale 检测] 本机尚未安装 Tailscale 客户端。');
    if (isMac && commandExists('brew') && isInteractive) {
      console.log('  方式 A：现在由本脚本通过 Homebrew 自动安装官方桌面版 (tailscale-app)');
      console.log('  方式 B：稍后去 Mac App Store 搜索「Tailscale」免费下载');
      const ans = await askLine('\n是否现在用 Homebrew 自动安装 Tailscale？[y/N] (直接回车先跳过): ');
      if (/^y(es)?$/i.test(ans)) {
        console.log('\n[安装] 正在执行 brew install --cask tailscale-app ...');
        const installRes = spawnSync('brew', ['install', '--cask', 'tailscale-app'], {
          stdio: 'inherit',
        });
        if (installRes.status === 0) {
          console.log('[安装] Tailscale 已安装完成，正在为您打开 Tailscale 应用...');
          spawnSync('open', ['-a', 'Tailscale'], { stdio: 'ignore' });
          await askLine(
            '请在屏幕右上角菜单栏点击 Tailscale 图标完成登录并开启连接，然后按【回车】继续: ',
          );
          ts = inspectTailscale();
        } else {
          console.warn('[提示] Homebrew 安装未完成，可稍后通过 Mac App Store 安装 Tailscale。');
        }
      }
    } else if (isWin && commandExists('winget') && isInteractive) {
      console.log('  方式 A：现在由本脚本通过 winget 自动安装官方 Windows 版 Tailscale');
      console.log('  方式 B：手动前往 https://tailscale.com/download/windows 下载安装');
      const ans = await askLine('\n是否现在用 winget 自动安装 Tailscale？[y/N] (直接回车先跳过): ');
      if (/^y(es)?$/i.test(ans)) {
        console.log('\n[安装] 正在执行 winget install -e --id Tailscale.Tailscale ...');
        const installRes = spawnSync(
          'winget',
          [
            'install',
            '-e',
            '--id',
            'Tailscale.Tailscale',
            '--accept-source-agreements',
            '--accept-package-agreements',
          ],
          { stdio: 'inherit', shell: true },
        );
        if (installRes.status === 0) {
          console.log('[安装] Tailscale 已安装完成，正在尝试打开 Tailscale...');
          for (const gui of [
            'C:\\Program Files\\Tailscale\\tailscale-ipn.exe',
            'C:\\Program Files (x86)\\Tailscale\\tailscale-ipn.exe',
          ]) {
            if (fs.existsSync(gui)) {
              spawn(gui, [], { detached: true, stdio: 'ignore' }).unref();
              break;
            }
          }
          await askLine('请在右下角系统托盘点击 Tailscale 登录并开启连接，完成后按【回车】继续: ');
          ts = inspectTailscale();
        }
      }
    } else if (isWin) {
      console.log('  -> 请安装 Windows 版 Tailscale：https://tailscale.com/download/windows');
    } else {
      console.log('  -> 安装方式 1（推荐）：终端执行 brew install --cask tailscale-app');
      console.log('  -> 安装方式 2：在 Mac App Store 搜索「Tailscale」免费安装并登录。');
    }
    return ts;
  }

  if (ts.installed && !ts.selfIp) {
    console.log(`\n[Tailscale 检测] 已安装，但当前状态为: ${ts.backendState}（尚未获取到 100.x.x.x 地址）`);
    if (isMac) {
      spawnSync('open', ['-a', 'Tailscale'], { stdio: 'ignore' });
    } else if (isWin) {
      for (const gui of [
        'C:\\Program Files\\Tailscale\\tailscale-ipn.exe',
        'C:\\Program Files (x86)\\Tailscale\\tailscale-ipn.exe',
      ]) {
        if (fs.existsSync(gui)) {
          spawn(gui, [], { detached: true, stdio: 'ignore' }).unref();
          break;
        }
      }
    }
    if (isInteractive) {
      await askLine(
        '已尝试唤起 Tailscale：请点击系统栏 Tailscale 图标登录/开启开关，完成后按【回车】重新检测 (直接回车亦可先用局域网启动): ',
      );
      ts = inspectTailscale();
    }
  }

  return ts;
}

function runNpmSync(npmArgs, label) {
  console.log(`\n[准备] ${label}...`);
  const cmd = isWin ? 'npm.cmd' : 'npm';
  const res = spawnSync(cmd, npmArgs, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: isWin,
  });
  if (res.status !== 0) {
    console.error(`\n[失败] "${label}" 执行失败 (退出码 ${res.status ?? 1})。`);
    process.exit(res.status ?? 1);
  }
}

function ensureDependenciesAndBuild() {
  if (!fs.existsSync(path.join(repoRoot, 'node_modules'))) {
    runNpmSync(['install'], '首次运行，正在安装依赖 (npm install)');
  }
  const required = [
    path.join(repoRoot, 'packages/shared/dist/index.js'),
    path.join(repoRoot, 'packages/server/dist/index.js'),
    path.join(repoRoot, 'packages/web/dist/index.html'),
  ];
  if (forceRebuild || required.some((p) => !fs.existsSync(p))) {
    runNpmSync(['run', 'build'], '正在编译共享契约与服务端');
    runNpmSync(['run', 'build:web'], '正在打包前端桌面端资源');
  }
}

function httpGetJson(url, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const start = Date.now();
    const req = http.get(url, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(body);
        } catch {
          // ignore non-json
        }
        resolve({
          ok: res.statusCode === 200,
          statusCode: res.statusCode ?? 0,
          ms: Date.now() - start,
          json,
        });
      });
    });
    req.on('error', (err) => {
      resolve({ ok: false, statusCode: 0, ms: Date.now() - start, error: err.message });
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve({ ok: false, statusCode: 0, ms: Date.now() - start, error: 'timeout' });
    });
  });
}

async function waitForHealth(port, timeoutMs = 12_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = await httpGetJson(`http://127.0.0.1:${port}/api/health`, 800);
    if (res.ok) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function checkMacFirewallNote() {
  if (!isMac) return null;
  try {
    const out = execFileSync(
      '/usr/libexec/ApplicationFirewall/socketfilterfw',
      ['--getglobalstate'],
      { encoding: 'utf8', timeout: 1500 },
    );
    if (/enabled/i.test(out)) {
      return 'macOS 应用防火墙当前处于开启状态；若系统弹窗询问 node 是否允许传入连接，请点击「允许」。';
    }
    return 'macOS 应用防火墙未拦截入站端口（畅通）。';
  } catch {
    return null;
  }
}

function copyToClipboard(text) {
  if (noClipboard) return false;
  try {
    if (isMac) {
      return spawnSync('pbcopy', [], { input: text, encoding: 'utf8' }).status === 0;
    }
    if (isWin) {
      return spawnSync('clip', [], { input: text, encoding: 'utf8' }).status === 0;
    }
  } catch {
    return false;
  }
  return false;
}

function openBrowser(url) {
  if (noOpenBrowser) return;
  try {
    if (isMac) {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else if (isWin) {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // ignore
  }
}

async function runConnectivitySelfTest({ port, ts, lanIps }) {
  console.log('\n-------------------- 连通性实测体检报告 --------------------');

  const localRes = await httpGetJson(`http://127.0.0.1:${port}/api/health`);
  console.log(
    `  ${localRes.ok ? '[通过]' : '[失败]'} 本机回环测试   http://127.0.0.1:${port}/api/health` +
      (localRes.ok ? ` (${localRes.ms}ms)` : ` (${localRes.error ?? localRes.statusCode})`),
  );

  if (lanIps[0]) {
    const lanRes = await httpGetJson(`http://${lanIps[0]}:${port}/api/health`);
    console.log(
      `  ${lanRes.ok ? '[通过]' : '[失败]'} 同 Wi-Fi 网卡   http://${lanIps[0]}:${port}/api/health` +
        (lanRes.ok ? ` (${lanRes.ms}ms)` : ` (${lanRes.error ?? lanRes.statusCode})`),
    );
  } else {
    console.log('  [跳过] 同 Wi-Fi 网卡   未检出局域网 IPv4');
  }

  if (ts.selfIp) {
    const tsRes = await httpGetJson(`http://${ts.selfIp}:${port}/api/health`);
    console.log(
      `  ${tsRes.ok ? '[通过]' : '[失败]'} Tailscale 网卡 http://${ts.selfIp}:${port}/api/health` +
        (tsRes.ok ? ` (${tsRes.ms}ms)` : ` (${tsRes.error ?? tsRes.statusCode})`),
    );
  } else {
    console.log('  [待连] Tailscale 网卡 尚未登录 Tailscale（登录后重新双击即可自动探测 100.x.x.x）');
  }

  const presenceRes = await httpGetJson(`http://127.0.0.1:${port}/api/presence`);
  if (presenceRes.ok && presenceRes.json?.presence) {
    const p = presenceRes.json.presence;
    console.log(
      `  [通过] 书架雷达接口   在线 ${p.onlineCount} 人 | 雷达识别 Tailscale=${p.radmin?.tailscaleIp ?? '未检出'} | 局域网=${p.radmin?.lanIp ?? '未检出'}`,
    );
  } else {
    console.log('  [提示] 书架雷达接口暂不可达');
  }

  const fwNote = checkMacFirewallNote();
  if (fwNote) {
    console.log(`  [安全] ${fwNote}`);
  }
  console.log('------------------------------------------------------------');
}

function printSummaryBanner({ port, inviteCode, ts, lanIps, copiedUrl, reusedExisting }) {
  console.log('\n====================================================================');
  console.log('       星屑私密桌游藏书阁 (DeskGame) — Mac + Tailscale 联机主机');
  console.log('====================================================================');
  console.log(`  运行状态               : ${reusedExisting ? '复用当前已在运行的 3001 主机' : '已启动新主机实例 (0.0.0.0:' + port + ')'}`);
  console.log(`  本机访问入口           : http://127.0.0.1:${port}`);
  if (lanIps[0]) {
    console.log(`  同 Wi-Fi 局域网入口    : http://${lanIps[0]}:${port}`);
  }
  if (ts.selfIp) {
    console.log(`  Tailscale 异地跨网入口 : http://${ts.selfIp}:${port}  <-- 发给异地 Win/Mac/手机好友！`);
    if (ts.dnsName) {
      console.log(`  Tailscale MagicDNS     : http://${ts.dnsName}:${port}`);
    }
  } else {
    console.log('  Tailscale 异地跨网入口 : [未连接] 安装并登录 Tailscale 后自动生成 http://100.x.x.x:' + port);
  }
  console.log(`  藏书阁入场口令         : ${inviteCode}`);
  if (copiedUrl) {
    console.log(`  已复制到剪贴板         : ${copiedUrl}`);
  }

  if (ts.peers.length > 0) {
    console.log('--------------------------------------------------------------------');
    console.log(`  当前 Tailscale 网络中的其他设备 (共 ${ts.peers.length} 台):`);
    for (const peer of ts.peers.slice(0, 10)) {
      const tag = peer.online ? '在线' : '离线';
      console.log(`    - [${tag}] ${peer.hostName} (${peer.os || 'device'})  ->  ${peer.ip}`);
    }
  }

  console.log('--------------------------------------------------------------------');
  console.log('  [1 分钟自测 Tailscale 异地互联方法]');
  console.log('    1. 手机装好 Tailscale 登录同一账号，关掉 Wi-Fi 改用 4G/5G 流量');
  console.log(`    2. 手机浏览器打开 ${ts.selfIp ? `http://${ts.selfIp}:${port}` : `http://<你的100.x.x.x>:${port}`}`);
  console.log(`    3. 输入口令 ${inviteCode} 进书架，右上角在线人数变 2 人即大功告成！`);
  console.log('  [拉外地朋友（不同账号）方法]');
  console.log('    登录 https://login.tailscale.com/admin/machines -> 找到本机点 Share 分享给朋友账号即可免费直连！');
  console.log('====================================================================\n');
}

async function main() {
  checkNodeVersion();

  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? '0.0.0.0';
  const inviteCode = process.env.SERVER_INVITE_CODE ?? 'deskgame2026';
  const sqlitePath =
    process.env.SQLITE_PATH ?? path.join(repoRoot, 'data', 'deskgame.sqlite');

  const ts = await guideTailscaleSetup();
  const { lanIps } = scanNetworkIps();

  const existingHealth = await httpGetJson(`http://127.0.0.1:${port}/api/health`, 700);
  const alreadyRunning = Boolean(existingHealth.ok && existingHealth.json?.ok === true);

  if (checkOnly) {
    printSummaryBanner({
      port,
      inviteCode,
      ts,
      lanIps,
      copiedUrl: null,
      reusedExisting: alreadyRunning,
    });
    if (alreadyRunning) {
      await runConnectivitySelfTest({ port, ts, lanIps });
    } else {
      console.log(`[提示] 端口 ${port} 当前尚未启动桌游主机，运行不带 --check-only 的脚本即可一键开服。`);
    }
    return;
  }

  let child = null;
  if (!alreadyRunning) {
    ensureDependenciesAndBuild();
    fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });

    const serverEntry = path.join(repoRoot, 'packages/server/dist/index.js');
    child = spawn(
      process.execPath,
      ['--disable-warning=ExperimentalWarning', serverEntry],
      {
        cwd: repoRoot,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {
          ...process.env,
          HOST: host,
          PORT: String(port),
          SERVER_INVITE_CODE: inviteCode,
          SQLITE_PATH: sqlitePath,
        },
      },
    );

    const forwardSignal = (sig) => {
      if (child && !child.killed) child.kill(sig);
    };
    process.on('SIGINT', () => forwardSignal('SIGINT'));
    process.on('SIGTERM', () => forwardSignal('SIGTERM'));

    child.on('exit', (code) => {
      process.exit(code ?? 0);
    });

    const healthy = await waitForHealth(port);
    if (!healthy) {
      console.error(`[错误] 主机在端口 ${port} 未能按时就绪，请检查端口是否被其他程序占用。`);
      process.exit(1);
    }
  }

  const shareUrl = ts.selfIp
    ? `http://${ts.selfIp}:${port}`
    : lanIps[0]
      ? `http://${lanIps[0]}:${port}`
      : `http://127.0.0.1:${port}`;
  const copied = copyToClipboard(shareUrl);

  printSummaryBanner({
    port,
    inviteCode,
    ts,
    lanIps,
    copiedUrl: copied ? shareUrl : null,
    reusedExisting: alreadyRunning,
  });

  await runConnectivitySelfTest({ port, ts, lanIps });
  openBrowser(`http://127.0.0.1:${port}`);

  if (child) {
    console.log('[运行中] 星屑藏书阁主机持续监听中...（保持本窗口打开，按 Ctrl+C 停止服务）\n');
    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  } else if (isInteractive) {
    await askLine('当前正在复用已运行的桌游主机；按【回车】关闭本自检窗口...');
  }
}

main().catch((err) => {
  console.error('[启动失败]', err);
  process.exit(1);
});
