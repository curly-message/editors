// Runs inside VS Code: for each document the smoke run names, the language
// VS Code opens it in and the tokens it colours it by, written where the run
// reads them. It asserts nothing, so that what fails is said by the run.

const { writeFileSync } = require('node:fs');
const { commands, Uri, workspace } = require('vscode');

exports.activate = () => {};

exports.run = async () => {
  const read = [];

  for (const file of JSON.parse(process.env.CURLY_MESSAGE_SMOKE_FILES)) {
    const uri = Uri.file(file);
    const { languageId } = await workspace.openTextDocument(uri);

    read.push({ file, languageId, tokens: await commands.executeCommand('_workbench.captureSyntaxTokens', uri) });
  }

  writeFileSync(process.env.CURLY_MESSAGE_SMOKE_OUT, JSON.stringify(read));
};
