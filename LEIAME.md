# APEX

App pessoal de treino que funciona no navegador e pode ser instalado no celular. O plano completo está em `PROJETO.md`.

## Abrir no computador

Precisa do Node.js 22 ou mais novo. No terminal, dentro desta pasta:

```
npm install
npm run dev
```

Abra o endereço que aparecer. Os dados ficam no navegador usado, separados dos dados do celular.

## Usar no celular

O app precisa estar em um endereço `https` para ser instalado e funcionar sem internet.

No GitHub Pages: `BASE=/apex/ npm run build`, depois copie `dist/index.html` para `dist/404.html`. Em outra hospedagem:

1. `npm run build` gera a pasta `dist`.
2. Publique a pasta `dist` em uma hospedagem de site estático, com todas as rotas apontando para `index.html`.
3. Abra o endereço no celular e escolha "Adicionar à Tela de Início".

Use sempre o mesmo endereço: os dados ficam presos a ele. Sem conta, baixe uma cópia em Perfil toda semana.

## Comandos

- `npm test`: testes automáticos
- `npm run build`: confere os tipos e gera a versão final

## Onde está cada coisa

- `src/regras`: regras de carga; os números ficam em `config.ts`
- `src/dados`: banco local, exercícios, fichas, treinos e cópia
- `src/telas`: telas do app
- `testes`: testes automáticos

## Origem do que não é código

- Versículos: [Bíblia Livre](https://github.com/blivre/BibliaLivre), versão do texto crítico, © Diego Santos, Mario Sérgio e Marco Teles, licença [CC BY 3.0 BR](https://creativecommons.org/licenses/by/3.0/br/). Extraídos por `desenhos/biblia.py`. O crédito na aba Logos precisa continuar. Os devocionais foram escritos para o APEX.
- Gravuras (`public/gravuras`): Gustave Doré, 1866, domínio público, da coleção [notes-bible-plates](https://github.com/yzydotexe/notes-bible-plates). Foram recortadas e tingidas.
- Desenhos dos exercícios (`public/exercicios`): do [Workout Guide](https://github.com/bryllim/workout-guide), de Bryl Lim, com parte derivada do [Everkinetic](https://github.com/everkinetic/data), licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Foram recortados e reduzidos por `desenhos/importar.py`. Os esquemas de linha simples, de `desenhos/esquemas.py`, são do APEX e seguem a mesma licença. O crédito na página do exercício precisa continuar. Cada desenho novo deve ser conferido com o texto antes de entrar.
- Fontes: IM Fell Double Pica, IM Fell DW Pica (de Igino Marini), EB Garamond (só os algarismos) e Libre Franklin, licença OFL.

## Nomes antigos no código

O banco local e a cópia de dados continuam com o identificador `homem-funcional`. Trocar faria o app perder os dados já gravados.

## Conta e nuvem

- O app funciona sem conta. Com conta, `src/dados/sincronia.ts` baixa e envia o que mudou, e vale a alteração mais recente de cada registro.
- O banco fica no Supabase, projeto `apex`. A estrutura e as regras de acesso estão em `nuvem/esquema.sql`.
- Só cria conta quem está em `privado.emails_permitidos`, preenchida direto no banco.
- A chave em `src/dados/conta.ts` é pública. Nunca coloque aqui a chave `service_role` nem a senha do banco.
- Em Authentication > URL Configuration, o Site URL precisa ser o endereço do app, senão os links de e-mail abrem no lugar errado.
- No plano gratuito, o Supabase pausa projetos parados por alguns dias. O app continua funcionando, e basta religar no painel.

## Publicar

`./publicar.sh` testa, compila e publica no GitHub Pages.
