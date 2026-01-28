import * as vscode from 'vscode';
import { exec } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

const execAsync = promisify(exec);

export function activate(context: vscode.ExtensionContext) {

    // --- COMANDO 1: GERAR PR (O botão Sparkle) ---
    let cmdGenerate = vscode.commands.registerCommand('auto-pr.generate', async () => {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            vscode.window.showErrorMessage('Abra um projeto com Git primeiro!');
            return;
        }
        const rootPath = workspaceFolders[0].uri.fsPath;
        
        // Pega a configuração do workspace atual
        const config = vscode.workspace.getConfiguration('autoPr');
        const referenceBranch = config.get<string>('referenceBranch') || 'main';

        vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: `Gerando PR (Base: ${referenceBranch})...`,
            cancellable: false
        }, async () => {
            try {
                // Lógica de Git e IA (igual ao anterior)
                const { stdout: diffContent } = await execAsync(`git diff ${referenceBranch}..HEAD`, { cwd: rootPath });
                
                if (!diffContent.trim()) {
                    vscode.window.showWarningMessage(`Sem diferenças entre HEAD e ${referenceBranch}.`);
                    return;
                }

                const repoTemplatePath = path.join(rootPath, '.github', 'PULL_REQUEST_TEMPLATE.md');
                let templateContent = "";
                
                if (fs.existsSync(repoTemplatePath)) {
                    templateContent = fs.readFileSync(repoTemplatePath, 'utf-8');
                } else {
                    templateContent = config.get<string>('fallbackTemplate') || "";
                }

                const prDescription = await chamarIA(diffContent, templateContent);

                const doc = await vscode.workspace.openTextDocument({
                    content: prDescription,
                    language: 'markdown'
                });
                await vscode.window.showTextDocument(doc);

            } catch (error: any) {
                vscode.window.showErrorMessage(`Erro: ${error.message}`);
            }
        });
    });

    // --- COMANDO 2: DEFINIR BRANCH (No menu da engrenagem) ---
    let cmdSetBranch = vscode.commands.registerCommand('auto-pr.setBranch', async () => {
        const config = vscode.workspace.getConfiguration('autoPr');
        const currentBranch = config.get<string>('referenceBranch');

        const newBranch = await vscode.window.showInputBox({
            title: "Configurar Branch de Referência",
            prompt: "Digite o nome da branch base para este projeto (ex: develop, main)",
            value: currentBranch,
            placeHolder: "develop"
        });

        if (newBranch) {
            // Salva no nível do Workspace (.vscode/settings.json do projeto)
            // Assim não bagunça seus outros projetos
            await config.update('referenceBranch', newBranch, vscode.ConfigurationTarget.Workspace);
            vscode.window.showInformationMessage(`Branch de referência atualizada para: ${newBranch}`);
        }
    });

    // --- COMANDO 3: EDITAR TEMPLATE (No menu da engrenagem) ---
    let cmdEditTemplate = vscode.commands.registerCommand('auto-pr.editTemplate', () => {
        // Abre as configurações do VS Code filtrando direto na sua configuração
        vscode.commands.executeCommand('workbench.action.openSettings', 'autoPr.fallbackTemplate');
    });

    context.subscriptions.push(cmdGenerate, cmdSetBranch, cmdEditTemplate);
}

// --- Função Mock da IA ---
async function chamarIA(diff: string, template: string): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, 1500));
    return `# PR Gerado (Simulação)\n\n## Contexto\nTemplate usado:\n${template}\n\n## Diff\n${diff.substring(0, 100)}...`;
}

export function deactivate() {}