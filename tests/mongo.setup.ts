import { MongoMemoryServer } from 'mongodb-memory-server-core';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext { mongoUri: string }
}

/** A throwaway MongoDB for the run. Tests never use MONGO_URL from .env.local. */
export default async function setup(project: TestProject) {
  const server = await MongoMemoryServer.create();
  project.provide('mongoUri', server.getUri());
  return async () => { await server.stop(); };
}
