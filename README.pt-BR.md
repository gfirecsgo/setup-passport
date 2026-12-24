# SetupPassport

[English](README.md)

Formatou o PC? Recupere seu ambiente de desenvolvimento com IA sem guardar nenhuma senha ou chave.

![SetupPassport registrando um PC antigo e depois mostrando, no PC novo, o que falta e como recuperar](docs/demo.gif)

A maioria das ferramentas desse tipo copia seus arquivos de configuração e depois tenta filtrar os segredos. O SetupPassport nunca copia esses arquivos. Ele anota o que você tinha e, no PC novo, mostra como recuperar cada item.

Em troca, ele não traz de volta o conteúdo dos seus arquivos. Se você precisa disso, faça um backup deles à parte e use o passaporte como lista de conferência.

O SetupPassport cria um passaporte pequeno e legível do seu ambiente: ferramentas e versões, agentes de código, skills, plugins e extensões, nomes de servidores MCP, arquivos de instrução e nomes de variáveis de ambiente. Num PC novo, ele mostra o que falta e imprime os comandos de instalação para você revisar.

Ele nunca guarda senha, token, cookie, valor de variável de ambiente nem argumento de MCP.

## Começo rápido

Requer Node.js 18 ou mais novo.

No PC antigo:

```bash
npx setup-passport scan
```

Guarde os dois arquivos criados fora do PC, por exemplo em um repositório privado ou em um pendrive.

No PC novo, instale primeiro o Node.js (`winget install --id OpenJS.NodeJS.LTS -e` no Windows, `brew install node` no macOS ou [nodejs.org](https://nodejs.org)). Depois, na pasta do seu projeto:

```bash
npx setup-passport check setup-passport.json
npx setup-passport restore setup-passport.json --dry-run
```

O `check` mostra o que está instalado, o que falta e o que mudou de versão, incluindo skills, plugins, extensões, servidores MCP, arquivos de instrução, arquivos pessoais (só os nomes) e nomes de variáveis.

O `restore --dry-run` mostra o que fazer para cada item que falta: comandos de instalação das ferramentas, `git clone` das skills com repositório conhecido, comandos `claude plugin` dos plugins, `gemini extensions install` das extensões com repositório conhecido e a lista de servidores MCP para adicionar de novo. Ele não instala nada.

O `scan` nunca substitui um passaporte existente sem `--force`, então rodá-lo no PC novo não apaga a lista do antigo. Para guardar os dois, use `--out outro-nome.json`.

## Agentes de código

| Agente | O que é registrado |
| --- | --- |
| Claude Code | versão, skills, plugins, servidores MCP e nomes dos arquivos pessoais |
| Codex | versão, skills, servidores MCP e nomes dos arquivos pessoais |
| Gemini CLI | versão, skills, extensões, servidores MCP e nomes dos arquivos pessoais |
| Antigravity | versão, skills, nomes dos plugins, servidores MCP e nomes dos arquivos pessoais |
| Cursor | versão e servidores MCP |

Arquivos pessoais são os que você escreveu para o agente, como o `CLAUDE.md`, o `AGENTS.md` e o `GEMINI.md` globais, agentes, comandos, prompts e regras. O conteúdo deles nunca é gravado.

As conversas do ChatGPT, do Gemini e do Claude não são registradas. Elas ficam na sua conta, então basta entrar de novo no PC novo.

## Segurança

- Leitura somente, além de criar os dois arquivos do passaporte
- Sem chamadas de rede
- Sem valores secretos
- Sem valores de `.env`
- Sem argumentos ou valores de ambiente de MCP
- Endereço do repositório das skills, dos plugins e das extensões sem usuário, senha, token nem parâmetros
- Sem instalação automática
- Sem conta, telemetria ou envio para nuvem

Os nomes são gravados como estão. Um segredo usado como nome de skill, plugin, extensão, arquivo, servidor MCP ou variável apareceria no passaporte. Os arquivos são pequenos e legíveis, então dê uma olhada antes de compartilhar.

## Licença

MIT
