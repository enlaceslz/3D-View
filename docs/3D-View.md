# 3D-View

3D-View é uma instância de visualização de câmeras baseada no
[LightNVR](https://github.com/opensensor/lightNVR). Este é o fork mantido
em [enlaceslz/3D-View](https://github.com/enlaceslz/3D-View).

A implantação inicial usa a imagem oficial LightNVR **0.48.2**. Este ramo
parte do tag `v0.48.2` para manter a correspondência com a versão implantada.
O painel exibe a marca 3D-View e aponta o link do GitHub para este fork.
O backend continua sendo o LightNVR oficial. Para gerar a interface,
use a versão de Node definida em `web/package.json`, execute
`./scripts/extract_version.sh` na raiz e, em `web/`, execute
`npm ci --ignore-scripts` e `npm run build`. O conteúdo de `web/dist/`
pode ser montado em leitura em `/var/lib/lightnvr/www`, usando a mesma
versão do backend.

O código mantém a licença GPL-3.0 do upstream. Credenciais, certificados
privados, configuração local, bancos e inventário de câmeras não fazem
parte do repositório.
