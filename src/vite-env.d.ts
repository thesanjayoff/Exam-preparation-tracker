/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare module 'sql.js' {
  const initSqlJs: (config?: unknown) => Promise<{
    Database: new (data?: ArrayLike<number>) => {
      run: (sql: string, params?: unknown[]) => void;
      exec: (sql: string) => Array<{ columns: string[]; values: unknown[][] }>;
      export: () => Uint8Array;
      close: () => void;
    };
  }>;
  export default initSqlJs;
}
