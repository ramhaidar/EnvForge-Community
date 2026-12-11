; EnvHarbor Community NSIS customization.
; Does not force RequestExecutionLevel admin so per-user installs and uninstalls
; work without unnecessary UAC prompts, while allowElevation remains enabled.

!macro customInstall
  ${if} $installMode == "all"
    StrCpy $0 "/allusers"
  ${else}
    StrCpy $0 "/currentuser"
  ${endIf}
  ; Place /S first so NSIS native silent parsing and un.onInit both recognize it reliably.
  WriteRegStr SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}" QuietUninstallString '"$INSTDIR\${UNINSTALL_FILENAME}" /S $0'
!macroend

!macro customUnInit
  ${GetParameters} $R0
  ${GetOptions} $R0 "/S" $R1
  ${IfNot} ${Errors}
    SetSilent silent
  ${EndIf}
  ${GetOptions} $R0 "/s" $R1
  ${IfNot} ${Errors}
    SetSilent silent
  ${EndIf}
!macroend
