# SetupPassport

[English](README.md)

Formatou o PC? Recupere seu ambiente de desenvolvimento com IA sem guardar nenhuma senha ou chave.

O SetupPassport cria um passaporte pequeno e legível do seu ambiente: ferramentas e versões, agentes de código, skills, nomes de servidores MCP, arquivos de instrução e nomes de variáveis de ambiente. Num PC novo, ele mostra o que falta e imprime os comandos de instalação para você revisar.

Ele nunca guarda senha, token, cookie, valor de variável de ambiente nem argumento de MCP.

## Começo rápido

Requer Node.js 18 ou mais novo.

```bash
npx setup-passport scan
npx setup-passport check setup-passport.json
npx setup-passport restore setup-passport.json --dry-run
```

O `restore --dry-run` só mostra comandos sugeridos. Ele não instala nada.

## Segurança

- Leitura somente, além de criar os dois arquivos do passaporte
- Sem chamadas de rede
- Sem valores secretos
- Sem valores de `.env`
- Sem argumentos ou valores de ambiente de MCP
- Sem instalação automática
- Sem conta, telemetria ou envio para nuvem

## Licença

MIT
