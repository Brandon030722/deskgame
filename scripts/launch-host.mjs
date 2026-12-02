import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
process.chdir(repoRoot);

const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';
const args = new Set(process.argv.slice(2));
const forceRebuild = args.has('--rebuild');
const noOpenBrowser = args.has('--no-open') || process.env.NO_OPEN_BROWSER === '1';
const noClipboard = args.has('--no-clipboard') || process.env.NO_CLIPBOARD === '1';

function checkNodeVersion() {
  const [majorStr, minorStr] = process.versions.node.split('.');
  const major = Number(majorStr);
  const minor = Number(minorStr);
  if (major < 22 || (major === 22 && minor < 5)) {
    console.error(
      `[错误] 当前 Node.js 版本为 v${process.versions.node}，本平台需要 Node.js v22.5+ (内置 node:sqlite)。`,
    );
    console.error('请前往 https://nodejs.org/ 下载最新的 LTS 版本后重试。');
    process.exit(1);
  }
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
  const nodeModulesPath = path.join(repoRoot, 'node_modules');
  if (!fs.existsSync(nodeModulesPath)) {
    runNpmSync(['install'], '首次运行，正在安装项目依赖 (npm install)');
  }

  const requiredFiles = [
    path.join(repoRoot, 'packages/shared/dist/index.js'),
    path.join(repoRoot, 'packages/server/dist/index.js'),
    path.join(repoRoot, 'packages/web/dist/index.html'),
  ];
  const needsBuild = forceRebuild || requiredFiles.some((p) => !fs.existsSync(p));
  if (needsBuild) {
    runNpmSync(['run', 'build'], '正在编译共享契约与服务端 (@deskgame/shared + @deskgame/server)');
    runNpmSync(['run', 'build:web'], '正在打包前端桌面端资源 (@deskgame/web)');
  }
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
  const radminIps = [];
  const tailscaleIps = [];
  const lanIps = [];

  for (const [ifName, entries] of Object.entries(ifaces)) {
    if (!entries) continue;
    if (/docker|br-|veth|wsl|vmnet|vboxnet/i.test(ifName)) continue;

    for (const addr of entries) {
      if (addr.family !== 'IPv4' || addr.internal) continue;
      const ip = addr.address;
      if (ip.startsWith('169.254.')) continue;

      if (ip.startsWith('26.') || /radmin/i.test(ifName)) {
        radminIps.push(ip);
      } else if (isTailscaleCgnatIp(ip) || /tailscale/i.test(ifName)) {
        tailscaleIps.push(ip);
      } else if (isPrivateLanIp(ip)) {
        lanIps.push(ip);
      }
    }
  }

  lanIps.sort((a, b) => {
    const rank = (ip) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
    return rank(a) - rank(b);
  });

  return { radminIps, tailscaleIps, lanIps };
}

function copyToClipboard(text) {
  if (noClipboard) return false;
  try {
    if (isWin) {
      const res = spawnSync('clip', [], { input: text, encoding: 'utf8' });
      return res.status === 0;
    }
    if (isMac) {
      const res = spawnSync('pbcopy', [], { input: text, encoding: 'utf8' });
      return res.status === 0;
    }
  } catch {
    return false;
  }
  return false;
}

function openBrowser(url) {
  if (noOpenBrowser) return;
  try {
    if (isWin) {
      spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
    } else if (isMac) {
      spawn('open', [url], { detached: true, stdio: 'ignore' }).unref();
    } else {
      spawn('xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
    }
  } catch {
    // Non-fatal if OS cannot launch browser
  }
}

function probeHealth(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForHealth(port, timeoutMs = 12_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await probeHealth(port)) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function printBanner({ port, inviteCode, sqlitePath, radminIps, tailscaleIps, lanIps, copiedUrl }) {
  console.log('\n====================================================================');
  console.log('                  桌游工作台 (DeskGame) 主机已启动');
  console.log('====================================================================');
  console.log(`  本机访问入口          : http://127.0.0.1:${port}`);
  if (lanIps.length > 0) {
    for (const ip of lanIps) {
      console.log(`  同 Wi-Fi 局域网(Win+Mac): http://${ip}:${port}`);
    }
  } else {
    console.log('  同 Wi-Fi 局域网(Win+Mac): 未检出局域网 IP');
  }
  if (radminIps.length > 0) {
    for (const ip of radminIps) {
      console.log(`  Radmin VPN (Windows好友): http://${ip}:${port}`);
    }
  } else {
    console.log('  Radmin VPN (Windows好友): 未检出 26.x 网卡（如用 Radmin 请先登录组网）');
  }
  if (tailscaleIps.length > 0) {
    for (const ip of tailscaleIps) {
      console.log(`  Tailscale (Win+Mac 异地): http://${ip}:${port}`);
    }
  } else {
    console.log('  Tailscale (Win+Mac 异地): 未检出 100.x（异地有 Mac 好友建议装 Tailscale）');
  }
  console.log('--------------------------------------------------------------------');
  console.log(`  藏书阁入场口令 (Invite) : ${inviteCode}`);
  console.log(`  SQLite 战绩存档路径     : ${sqlitePath}`);
  if (copiedUrl) {
    console.log(`  已自动复制好友分享链接  : ${copiedUrl}`);
  }
  console.log('====================================================================');
  console.log('  提示：Windows 主机可同时运行 Radmin + Tailscale，Win 与 Mac 同桌开黑！');
  console.log('        保持本窗口运行即可联机；按 Ctrl+C 或关闭窗口即安全停服。');
  console.log('====================================================================\n');
}

async function main() {
  checkNodeVersion();
  ensureDependenciesAndBuild();

  const port = Number(process.env.PORT ?? 3001);
  const host = process.env.HOST ?? '0.0.0.0';
  const inviteCode = process.env.SERVER_INVITE_CODE ?? 'deskgame2026';
  const sqlitePath =
    process.env.SQLITE_PATH ?? path.join(repoRoot, 'data', 'deskgame.sqlite');

  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });

  const { radminIps, tailscaleIps, lanIps } = scanNetworkIps();
  const shareIp = tailscaleIps[0] ?? radminIps[0] ?? lanIps[0] ?? null;
  const shareUrl = shareIp ? `http://${shareIp}:${port}` : null;
  const copied = shareUrl ? copyToClipboard(shareUrl) : false;

  printBanner({
    port,
    inviteCode,
    sqlitePath,
    radminIps,
    tailscaleIps,
    lanIps,
    copiedUrl: copied ? shareUrl : null,
  });

  const serverEntry = path.join(repoRoot, 'packages/server/dist/index.js');
  const child = spawn(
    process.execPath,
    ['--disable-warning=ExperimentalWarning', serverEntry],
    {
      cwd: repoRoot,
      stdio: 'inherit',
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
    if (!child.killed) {
      child.kill(sig);
    }
  };
  process.on('SIGINT', () => forwardSignal('SIGINT'));
  process.on('SIGTERM', () => forwardSignal('SIGTERM'));

  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });

  const healthy = await waitForHealth(port);
  if (healthy) {
    console.log(`[就绪] 服务器已在 http://127.0.0.1:${port} 就绪！`);
    openBrowser(`http://127.0.0.1:${port}`);
  } else {
    console.warn('[提示] 服务正在初始化，请稍候手动打开浏览器访问上方地址。');
  }
}

main().catch((err) => {
  console.error('[启动失败]', err);
  process.exit(1);
});
