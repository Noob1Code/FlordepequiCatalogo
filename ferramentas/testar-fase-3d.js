#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const arquivo = path.resolve(
    __dirname,
    "../catalogo/css/estilo.css"
);

const css = fs.readFileSync(
    arquivo,
    "utf8"
);

let passou = 0;
let falhou = 0;

function teste(nome, condicao) {
    if (condicao) {
        passou += 1;
        console.log("OK  " + nome);
    } else {
        falhou += 1;
        console.error("ERRO " + nome);
    }
}


teste(
    "Fase 3D foi adicionada",
    css.includes("FASE 3D")
);


teste(
    "card não força mais altura total",
    css.includes(
        ".card-produto {\n    height: auto"
    )
);


teste(
    "conteúdo do produto usa altura automática",
    css.includes(
        "height: auto"
    )
);


teste(
    "configuração não usa mais margin-top auto",
    css.includes(
        ".produto-configuracao {\n    margin-top: 0"
    )
);


teste(
    "imagem usa object-fit contain",
    css.includes(
        "object-fit: contain"
    )
);


teste(
    "imagem prioriza topo da fotografia",
    css.includes(
        "object-position: center top"
    )
);


teste(
    "mobile usa proporção vertical 2 por 3",
    css.includes(
        "aspect-ratio: 2 / 3"
    )
);


teste(
    "opções visuais podem quebrar linha",
    css.includes(
        "flex-wrap: wrap"
    )
);


teste(
    "scroll horizontal das cores foi removido",
    css.includes(
        "overflow: visible"
    )
);


teste(
    "botão adicionar permanece estilizado",
    css.includes(
        ".produto-adicionar"
    )
);


console.log(
    "\nResultado: " +
    passou +
    " passou / " +
    falhou +
    " falhou."
);

process.exit(
    falhou ? 1 : 0
);