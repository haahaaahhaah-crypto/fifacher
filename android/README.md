# XFC para Android

Um invólucro WebView em volta do mesmo jogo que roda no navegador. Nada de
Unity, nada de porte: o gramado, a torcida, os uniformes, o áudio do estádio e a
narração continuam sendo gerados em código pelo JavaScript de `src/`.

> O nome do app é **XFC** (rótulo, ícone e versão), mas o `applicationId`
> continua `com.fifacher.app`: mudar o id faria o Android tratar o APK novo como
> outro aplicativo, instalando ao lado do antigo em vez de atualizar por cima.

## O que o CI entrega

O workflow `.github/workflows/android-apk.yml` compila e publica um `.apk`
assinado com chave de **debug** em *Releases* a cada push que toque no jogo ou
neste diretório. Esse APK instala direto no celular (sideload), sem loja.

**Download: <https://github.com/haahaaahhaah-crypto/fifacher/releases/latest>**

O corpo da release traz a verificação do próprio build (`apksigner`, `zipalign`
e a contagem de arquivos do jogo dentro do pacote) — um shell sem o jogo dentro
não passa.

> Se o repositório for um fork, o GitHub Actions vem **desativado**. Ative em
> **Settings → Actions → General → Allow all actions and reusable workflows** e
> o próximo push (ou *Run workflow*) gera o APK.

## Build local

Precisa de JDK 17, Android SDK (platform 34 + build-tools 34) e Gradle 8.7 —
ou simplesmente o Android Studio, que traz tudo.

```bash
node tools/stage-android.mjs     # copia o jogo para assets/www (gerado, fora do git)
cd android
gradle assembleDebug             # ou ./gradlew assembleDebug se você gerou o wrapper
# → app/build/outputs/apk/debug/app-debug.apk
```

No Android Studio: **Open** → escolha a pasta `android/` → Run. Rode o script de
staging antes, senão o app abre sem jogo dentro.

## Detalhes que importam

- **`WebViewAssetLoader`** serve o jogo em `https://appassets.androidplatform.net/assets/www/`.
  Não é rede: os bytes saem de dentro do APK. Isso existe porque `index.html`
  usa ES modules + import map, e um módulo carregado de `file://` é bloqueado por
  CORS no Chromium. Com uma origem de verdade, o jogo carrega sem nenhuma
  alteração.
- **Zero permissões.** O manifest não pede nem `INTERNET`: não há para onde
  mandar dados, porque não há requisição nenhuma.
- **Paisagem, tela cheia, tela sempre ligada**, e o `rAF` pausa quando o app vai
  para segundo plano (`WebView.onPause`) — nada de partida simulada no bolso.
- **Narração vira legenda.** O Android WebView não implementa `speechSynthesis`
  (só o Chrome completo implementa). O jogo já desenha legenda para toda fala,
  então a cabine continua aparecendo na tela; o áudio sintetizado do estádio
  funciona normalmente. Para ter voz, use a versão instalada pelo Chrome (PWA).
- **Controles**: o jogo detecta ponteiro grosso e monta o thumbstick flutuante e
  o pad de quatro botões sozinho. Não há controle nativo no shell.
- **Qualidade**: o governador de `src/perf.js` começa em `LEVE` no celular e se
  ajusta ao tempo de frame. O chip no canto superior direito troca o nível.

## Assinatura de release

`assembleRelease` também assina com a chave de debug de propósito, para que o
APK gerado instale por sideload. Antes de qualquer coisa parecida com publicação
em loja, troque por um keystore próprio em `app/build.gradle`.
