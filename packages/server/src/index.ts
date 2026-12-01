import { buildApp } from './app.js';

async function main() {
  const app = await buildApp();
  await app.fastify.listen({ port: app.config.port, host: app.config.host });
  app.fastify.log.info(
    `DeskGame backend listening on http://${app.config.host}:${app.config.port}`,
  );

  const shutdown = async () => {
    await app.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
