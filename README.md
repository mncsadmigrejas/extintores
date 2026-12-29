# MNCS | Safe: controle de extintores das igrejas Mananciais

- **index.html**: app das igrejas. Cada igreja abre o próprio link, fotografa o local de cada extintor e responde a 5 passos. Funciona sem internet e envia depois.
- **admin.html**: painel da administração. Andamento por igreja, vencidos e a vencer, envio dos links pelo WhatsApp e relatório em PDF.
- **servidor/Code.gs**: Google Apps Script ligado à planilha "Extintores - Igrejas Mananciais (Banco de dados)".

Senha do administrador e códigos das igrejas ficam só na planilha, nunca neste repositório (ele é público).

## Instalar o servidor (uma vez)
1. Planilha > Extensões > Apps Script. Cole o `servidor/Code.gs` e salve.
2. Execute a função `setup` e autorize com a conta dona da planilha. Ela cria as abas, os códigos, a senha e a pasta de fotos.
3. Implantar > Nova implantação > App da Web. Executar como: **Eu**. Quem pode acessar: **Qualquer pessoa**.
4. Coloque o endereço que termina em `/exec` em `config.js`.

## Mudou o Code.gs?
Implantar > Gerenciar implantações > editar > Versão: Nova versão. O endereço continua o mesmo.

## Dia a dia
- Tirar uma igreja: aba Igrejas, coluna Ativa = NÃO.
- Cadastro apagado no app continua na aba Extintores como EXCLUÍDO.
- Validade: vale até o último dia do mês da recarga e até o fim do ano do teste hidrostático.
