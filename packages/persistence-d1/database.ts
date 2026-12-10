export interface D1Result<T = unknown> {
  results: T[];
  success: boolean;
  meta: { changes: number };
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = unknown>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export function statement(database: D1Database, sql: string, ...values: unknown[]) {
  return database.prepare(sql).bind(...values);
}

export async function all<T>(database: D1Database, sql: string, ...values: unknown[]): Promise<T[]> {
  return (await statement(database, sql, ...values).all<T>()).results;
}

export function first<T>(database: D1Database, sql: string, ...values: unknown[]): Promise<T | null> {
  return statement(database, sql, ...values).first<T>();
}
