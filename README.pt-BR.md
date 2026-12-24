# SetupPassport

[English](README.md)

Formatou o PC? Recupere seu ambiente de desenvolvimento com IA sem guardar nenhuma senha ou chave.

O SetupPassport cria um passaporte pequeno e legível do seu ambiente: ferramentas e versões, agentes de código, skills, nomes de servidores MCP, arquivos de instrução e nomes de variáveis de ambiente. Num PC novo, ele mostra o que falta e imprime os comandos de instalação para você revisar.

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

O `check` mostra o que está instalado, o que falta e o que mudou de versão, incluindo skills, servidores MCP, arquivos de instrução e nomes de variáveis.

O `restore --dry-run` mostra o que fazer para cada item que falta: comandos de instalação das ferramentas, `git clone` das skills com repositório conhecido e a lista de servidores MCP para adicionar de novo. Ele não instala nada.

O `scan` nunca substitui um passaporte existente sem `--force`, então rodá-lo no PC novo não apaga a lista do antigo. Para guardar os dois, use `--out outro-nome.json`.

## Segurança

- Leitura somente, além de criar os dois arquivos do passaporte
- Sem chamadas de rede
- Sem valores secretos
- Sem valores de `.env`
- Sem argumentos ou valores de ambiente de MCP
- Endereço do repositório das skills sem usuário, senha, token nem parâmetros
- Sem instalação automática
- Sem conta, telemetria ou envio para nuvem

Os nomes são gravados como estão. Um segredo usado como nome de skill, servidor MCP ou variável apareceria no passaporte. Os arquivos são pequenos e legíveis, então dê uma olhada antes de compartilhar.

## Licença

MIT
