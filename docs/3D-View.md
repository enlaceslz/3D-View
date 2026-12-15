# 3D-View

3D-View é uma instância de visualização de câmeras baseada no
[LightNVR](https://github.com/opensensor/lightNVR). Este é o fork mantido
em [enlaceslz/3D-View](https://github.com/enlaceslz/3D-View).

A implantação usa a imagem oficial LightNVR **0.51.0**. Este ramo parte
do tag `v0.51.0` para manter a correspondência com a versão implantada,
depois de passar pela `0.48.2`. O painel exibe a marca 3D-View e aponta
o link do GitHub para este fork.
O backend continua sendo o LightNVR oficial.

## Interface e idioma

O primeiro acesso abre em português do Brasil, mesmo se o navegador
estiver em outro idioma. A referência da API também abre em português.
O seletor registra escolhas explícitas por navegador; a opção de usar o
idioma do navegador precisa ser selecionada para seguir essa preferência.

## Gerar a interface

Use a versão do Node indicada em `web/package.json`:

```sh
./scripts/extract_version.sh
cd web
npm ci --ignore-scripts
npm run build
```

Monte `web/dist/` em somente leitura em `/var/lib/lightnvr/www`, usando a
mesma versão do backend. A [documentação de Docker do upstream](DOCKER.md)
descreve a instalação do backend e as opções de configuração.

## Operação

- **Ao vivo:** WebRTC, MSE ou HLS no navegador. Ative o som pelo
  alto-falante da câmera. O quiosque pode abrir direto no Mural.
- **Descoberta ONVIF:** a instalação consulta a rede cabeada e o Wi‑Fi
  de câmeras. Descobrir um dispositivo não valida suas credenciais.
- **Cadastro Intelbras:** no cadastro manual, use a chave do dispositivo
  na URL RTSP. Se for usar ONVIF, preencha a credencial ONVIF no campo
  separado. A senha do painel não autentica na câmera. Em modelos cujo
  cliente RTSP nativo do go2rtc recusa a autenticação, o campo de
  substream aceita o prefixo `ffmpeg:rtsp://...`; o Mural usa
  `<nome>_sub` nas telas e volta ao stream principal em tela cheia.
  Com uma única câmera, usa o principal mesmo em grade.
- **Gravações:** na instalação ao vivo, o SSD é reservado ao sistema.
  A gravação exige um disco dedicado montado; sem ele, a visualização
  continua e o destino de gravação fica somente leitura.
- **Recuperação do Mural:** cada player conta os quadros apresentados e,
  após 4 s sem avanço, refaz a oferta só para si. Enquanto o go2rtc
  reinicia, o proxy responde 502 de imediato e a nova tentativa é feita a
  cada 1 s; a escada normal começa em 2 s. Não é usada rota administrativa
  nem a API interna do go2rtc. Em fluxos com fonte própria, o backend
  reinicia o go2rtc ao receber `POST /api/streams/<nome>/refresh`; um vigia
  do host faz essa chamada em cerca de 1 s e usa o reinício do contêiner só
  como reserva.

## Inventário físico e recursos

**Sistema → Hardware do servidor** separa o equipamento físico dos
limites do contêiner. Em um host Linux, `scripts/host-inventory.py` recebe o
caminho de saída e coleta DMI, CPU, RAM utilizável, GPU/driver, discos e
estado HDMI. A implantação atualiza o JSON a cada minuto e o serve em
`/api/3d-view/host-inventory`, no mesmo domínio do painel, com autorização
administrativa. Sem coleta recente, o painel informa indisponibilidade.
O inventário não lê SMART, número de série, MAC ou credenciais e não
precisa expor os dispositivos de bloco ao contêiner.

## Capacidade e 16 câmeras

No Dell com 6 CPUs e 7,6 GiB e quiosque local, o teto configurado para
o backend é de **4 CPUs, 4 GiB de RAM e 512 processos**. A capacidade
para 16 câmeras simultâneas ainda requer homologação. Dimensione rede,
backend e navegador com a carga real:

- Cadastre o **substream** de cada câmera para o Mural e use o stream
  principal em tela cheia. Compare a soma das taxas de bits e seus picos
  com a capacidade útil do enlace; a resolução sozinha não determina
  a largura de banda necessária.
- Prefira cabeamento Gigabit. Monitore perdas e variações de latência
  durante o teste de vídeo.
- Ajuste `max_streams` (padrão 32) e `proxy_max_inflight` (padrão 16;
  use 32 para 16 telas HLS) em `lightnvr.ini`.
- Valide em etapas, com o Mural no HDMI: 1 câmera/5 min, 2/15 min,
  4/30 min, depois 8 e 16. Exija ≥95% de avanço, pausas ≤3 s, zero
  reconexões espontâneas e recuperação ≤15 s.
- A gravação continua condicionada a um disco dedicado validado.


O código mantém a licença GPL-3.0 do upstream. Credenciais, certificados
privados, configuração local, bancos e inventário de câmeras não fazem
parte do repositório.
