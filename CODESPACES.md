# Usar o sistema pelo navegador (GitHub Codespaces)

O sistema roda num computador do GitHub e abre numa aba do navegador, sem instalar nada.
A conta pessoal do GitHub tem uma cota gratuita de horas por mês, e o Codespace desliga
sozinho após 30 minutos sem uso (os dados ficam guardados nele).

## Abrir

1. Entre em https://github.com/natanfreitasjp-prog/NOVO-GESTAOCOMPRAS
2. Clique no botão verde **Code** → aba **Codespaces** → **Create codespace on main**.
3. Na primeira vez leva uns 3 a 5 minutos. Quando terminar, o terminal mostra os endereços
   e o sistema abre sozinho numa nova aba. Se não abrir, vá na aba **PORTS** (parte de baixo)
   e clique no globo da linha **Sistema (real)** ou **Demonstração**.

Nas próximas vezes, entre em https://github.com/codespaces e clique no Codespace existente.

## Dois ambientes

| Porta | Ambiente | Acesso |
|---|---|---|
| 3001 | **Sistema real** — começa vazio | No primeiro acesso, cadastre o coordenador na própria tela |
| 3002 | **Demonstração** — faixa amarela, dados fictícios | `coordenador@demo.local` ou `ana@demo.local`, senha `demo1234` |

## Atualizar depois de melhorias

Abra um terminal (+) no Codespace e rode:

```
bash .devcontainer/atualizar.sh
```

## Observações

- Os endereços do Codespace são privados: só quem está logado na sua conta do GitHub abre.
- Para uso diário pela equipe, o ideal é hospedar num servidor (veja o README).
