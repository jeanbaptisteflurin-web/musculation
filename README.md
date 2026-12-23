# Surcharge Progressive — Suivi Musculation

Application web responsive (ordinateur & mobile en salle) de suivi hebdomadaire de musculation et de gestion de la surcharge progressive par exercice.

**Application en ligne :** https://musculation-suivi-ejfsvkukia-nw.a.run.app

## Fonctionnalités

- **Suivi hebdomadaire (`S1` → `Sn`)** pré-rempli avec l'historique initial (`S1`–`S5`) dès la première connexion avec un compte Google.
- **Modulation rapide par exercice** : boutons `− / +` tactiles pour le poids (avec pas d'incrément configurable par exercice : `±0,5`, `±1`, `±1,25`, `±2`, `±2,5`, `±5 kg`), le nombre de séries et les répétitions, plus un mode **Détail série par série**.
- **Moteur de surcharge progressive** : mode *Double progression* (montée des répétitions jusqu'au plafond puis augmentation de charge), *Linéaire en poids* ou *Manuel*, avec génération automatique de la semaine suivante en un clic.
- **Trois vues complémentaires** :
  - **Séance & Semaine** : saisie rapide et suivi de la semaine en cours.
  - **Tableau `S1 → Sn`** : vue matricielle synthétique avec indicateurs de progression et records.
  - **Graphiques & PR** : évolution de la charge max, du volume total et du 1RM estimé par exercice, plus tableau des records personnels.
- **Export CSV** (UTF-8 BOM compatible Excel).

## Développement local

```bash
npm install
npm run dev
```

Pour compiler et démarrer le serveur de production :

```bash
npm run build
npm start
```
