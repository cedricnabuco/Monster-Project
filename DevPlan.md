# Plano de Desenvolvimento — Monster Project 🖤⚡

Este documento concentra as **ideias futuras e o backlog** do projeto. Serve como
guia de evolução: o que ainda não está implementado, o que vem a seguir e as
funcionalidades planejadas para fases posteriores.

> O que **já foi feito** (funcionalidades entregues, correções, migrações e decisões de
> arquitetura consolidadas) está registrado no [DevHistory.md](./DevHistory.md).
> As funcionalidades do núcleo (MVP) e as instruções de uso estão no
> [README](./README.md). Aqui ficam apenas os próximos passos.
>
> As notas de implementação abaixo vêm de uma análise do código atual
> (`.agents/tasks/app-improvement-analysis.md`). Decisões marcadas com **(decidir)**
> precisam de confirmação antes de implementar.

---

## 🧭 Backlog de funcionalidades

### Diário e catálogo

- **`color` ambíguo** — o seed grava nomes em PT ("Preto/Prata") e o form grava hex;
  nomes em PT não são cores CSS válidas e caem no fallback. **(decidir)** normalizar
  `color` para hex (ou adicionar `color_hex`) — pré-requisito das bolinhas de cor no
  diário.
- **Seleção de Monster no diário com marcadores de cor** — mostrar uma ou mais bolinhas de
  cor ao lado do nome (ex: Branco = branco; Mango Loco = laranja + amarelo), e ordenar a
  lista pelos mais recentemente consumidos primeiro.
  - A ordenação por "mais recente" é um quick win (usa os logs já carregados). As bolinhas
    de cor dependem de normalizar `color` (ver acima).
- **Editar lata pela UI** — falta o fluxo de **editar** uma lata existente direto pela
  tela. (Apagar já está implementado; ver DevHistory.)
- **Filtros e busca** no catálogo (cor, linha, cafeína, nota).
  - Pode ser no cliente (dados já vêm todos em `/monsters`) ou no servidor (query params).

---

## 🏆 Metas e gamificação

- **Wishlist** — marcar sabores que ainda quer experimentar.
- **Metas** — "experimentar toda a linha Ultra" etc.
- **Conquistas / badges** — gamificação leve.

---

## ✨ Extras

- **Localização opcional** de onde tomou (ponto marcado manualmente).
- **Comparador** — dois Monsters lado a lado.
- **Alerta de cafeína** — aviso ao passar de um limite diário (saúde).

---

## � Fases posteriores

- **Modo offline real** — registrar sem internet e sincronizar depois. Hoje o PWA só
  cacheia assets; exigiria IndexedDB + fila de sincronização + resolução de conflito.
- **Foto no registro diário** — foto do momento, não só do produto. Precisa de upload/
  armazenamento de imagem (campo em `ConsumptionLog` + storage).

---

## 🗺️ Ordem de ataque sugerida

> O histórico de tudo que já foi entregue está em [DevHistory.md](./DevHistory.md).

Próximos passos:

1. **`color` ambíguo** — normalizar para hex (ou `color_hex`); pré-requisito das bolinhas
   de cor no diário.
2. **Marcadores de cor + ordenação por recente** no diário.
3. **Editar lata pela UI** e **filtros/busca** no catálogo.
4. **Gamificação** (wishlist, metas, badges) e **extras** (localização, comparador, alerta
   de cafeína).
5. **Offline real e foto no diário** — fases posteriores (maior esforço).
