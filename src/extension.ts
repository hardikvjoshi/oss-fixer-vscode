import * as vscode from 'vscode';
import { execFileSync } from 'child_process';
import { scan } from './scan';

const DEP = /(pom\.xml|build\.gradle(\.kts)?|gradle\.lockfile|requirements[^/]*\.txt|pyproject\.toml|poetry\.lock|package(-lock)?\.json|yarn\.lock|pnpm-lock\.yaml)$/;

export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.lm.registerTool('ossFixer_scan', {
      async invoke() {
        const roots = vscode.workspace.workspaceFolders;
        if (!roots) throw new Error('Open a folder first.');
        const all = [];
        for (const r of roots) all.push(...await scan(r.uri.fsPath));
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify(all))]);
      }
    }),
    vscode.commands.registerCommand('ossFixer.fix', () =>
      vscode.commands.executeCommand('workbench.action.chat.open', { mode: 'agent', query: '/fix-oss-vulns' }))
  );

  const git = vscode.extensions.getExtension('vscode.git')!.exports.getAPI(1);
  const watch = (repo: any) => {
    const cwd = repo.rootUri.fsPath;
    let last = '';
    context.subscriptions.push(repo.state.onDidChange(async () => {
      if (!vscode.workspace.getConfiguration('ossFixer').get('runOnStage')) return;
      try {
        const staged = execFileSync('git', ['diff', '--cached', '--raw'], { cwd })
          .toString().split('\n').filter(l => DEP.test(l)).join('\n');
        if (staged === last) return;
        last = staged;
        if (staged && (await scan(cwd)).length) await vscode.commands.executeCommand('ossFixer.fix');
      } catch (e) {
        vscode.window.showErrorMessage(`OSS Fixer: ${e}`);
      }
    }));
  };
  git.repositories.forEach(watch);
  context.subscriptions.push(git.onDidOpenRepository(watch));
}
