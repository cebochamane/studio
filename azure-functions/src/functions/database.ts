// Lightweight database adapter shim used for local TypeScript builds and tests.
// Provides a minimal `getDatabase()` that returns a `request()` builder
// implementing `.input(name, value).query(sql)` and returning an empty recordset.

export function getDatabase() {
  function makeRequest() {
    const inputs: Record<string, any> = {};
    return {
      input(name: string, value: any) {
        inputs[name] = value;
        return this;
      },
      async query(_sql: string) {
        return { recordset: [] };
      }
    };
  }

  return Promise.resolve({ request: makeRequest });
}

export default getDatabase;
