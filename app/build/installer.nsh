; installer.nsh — complemento do instalador (electron-builder, nsis.include).
; O app cria um atalho por software (main.js → syncShortcuts): ao desinstalar, eles saem junto. Numa atualização
; o instalador também roda a desinstalação da versão antiga: aí os atalhos ficam (isUpdated).
!macro customUnInstall
  ${ifNot} ${isUpdated}
    Delete "$SMPROGRAMS\safelayer imagem.lnk"
    Delete "$SMPROGRAMS\safelayer vídeo.lnk"
    Delete "$SMPROGRAMS\safelayer motion.lnk"
    Delete "$SMPROGRAMS\safelayer marca.lnk"
    Delete "$DESKTOP\safelayer imagem.lnk"
    Delete "$DESKTOP\safelayer vídeo.lnk"
    Delete "$DESKTOP\safelayer motion.lnk"
    Delete "$DESKTOP\safelayer marca.lnk"
    ; os nomes de 30/11/2026 em diante (os de cima continuam, para quem não abriu o app depois da troca)
    Delete "$SMPROGRAMS\Safelayer Stroke.lnk"
    Delete "$SMPROGRAMS\Safelayer Cut.lnk"
    Delete "$SMPROGRAMS\Safelayer Motion.lnk"
    Delete "$SMPROGRAMS\Safelayer Mark.lnk"
    Delete "$DESKTOP\Safelayer Stroke.lnk"
    Delete "$DESKTOP\Safelayer Cut.lnk"
    Delete "$DESKTOP\Safelayer Motion.lnk"
    Delete "$DESKTOP\Safelayer Mark.lnk"
  ${endIf}
!macroend
