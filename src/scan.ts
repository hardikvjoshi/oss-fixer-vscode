import { execFile } from 'child_process';

export function scan(cwd: string): Promise<any[]> {
  return new Promise((resolve, reject) => {
    execFile('osv-scanner', ['scan', 'source', '-r', '--format', 'json', '.'],
      { cwd, maxBuffer: 20 * 1024 * 1024 }, (err: any, stdout, stderr) => {
        if (err?.code === 'ENOENT') return reject(new Error('osv-scanner is not installed or not on PATH.'));
        if (err?.code === 128) return resolve([]); // no packages found
        if (err && err.code !== 1) return reject(new Error(stderr || err.message));
        try {
          resolve((JSON.parse(stdout).results ?? []).flatMap((r: any) =>
            (r.packages ?? []).filter((p: any) => p.vulnerabilities?.length).map((p: any) => ({
              file: r.source.path, name: p.package.name, version: p.package.version,
              advisories: p.vulnerabilities.map((v: any) => ({
                id: v.id,
                fixed: (v.affected ?? []).filter((a: any) => a.package?.name === p.package.name)
                  .flatMap((a: any) => a.ranges ?? []).filter((g: any) => g.type !== 'GIT')
                  .flatMap((g: any) => g.events ?? []).map((e: any) => e.fixed).filter(Boolean)
              }))
            }))));
        } catch (e) { reject(e); }
      });
  });
}
