#!/usr/bin/env node
"use strict";

/*
|--------------------------------------------------------------------------
| Flor de Pequi
| Testes estáticos - Fase 3B
|--------------------------------------------------------------------------
*/

const fs = require("fs");
const path = require("path");


const arquivoCss = path.resolve(
    __dirname,
    "../catalogo/css/estilo.css"
);


const arquivoHtml = path.resolve(
    __dirname,
    "../catalogo/index.html"
);


if (!fs.existsSync(arquivoCss)) {
    console.error(
        "ERRO: catalogo/css/estilo.css não encontrado."
    );

    process.exit(1);
}


if (!fs.existsSync(arquivoHtml)) {
    console.error(
        "ERRO: catalogo/index.html não encontrado."
    );

    process.exit(1);
}


const css = fs.readFileSync(
    arquivoCss,
    "utf8"
);


const html = fs.readFileSync(
    arquivoHtml,
    "utf8"
);


let passou = 0;
let falhou = 0;


function teste(nome, condicao) {

    if (condicao) {

        passou += 1;

        console.log(
            "OK  " + nome
        );

    } else {

        falhou += 1;

        console.error(
            "ERRO " + nome
        );
    }
}


/*
|--------------------------------------------------------------------------
| Grade
|--------------------------------------------------------------------------
*/

teste(
    "desktop grande possui quatro colunas",
    css.includes(
        "@media (min-width: 1180px)"
    ) &&
    css.includes(
        "repeat(4, minmax(0, 1fr))"
    )
);


teste(
    "notebook possui três colunas",
    css.includes(
        "(min-width: 900px)"
    ) &&
    css.includes(
        "(max-width: 1179px)"
    ) &&
    css.includes(
        "repeat(3, minmax(0, 1fr))"
    )
);


teste(
    "tablet possui duas colunas",
    css.includes(
        "(min-width: 640px)"
    ) &&
    css.includes(
        "(max-width: 899px)"
    ) &&
    css.includes(
        "repeat(2, minmax(0, 1fr))"
    )
);


teste(
    "celular possui uma coluna",
    css.includes(
        "@media (max-width: 639px)"
    ) &&
    css.includes(
        "grid-template-columns: 1fr"
    )
);


/*
|--------------------------------------------------------------------------
| Imagem
|--------------------------------------------------------------------------
*/

teste(
    "imagem do produto usa aspect-ratio",
    css.includes(
        "aspect-ratio: 3 / 4"
    )
);


/*
|--------------------------------------------------------------------------
| Touch
|--------------------------------------------------------------------------
*/

teste(
    "controles mobile possuem alvo de toque adequado",
    css.includes(
        "min-height: 44px"
    )
);


teste(
    "CSS possui tratamento para dispositivo de toque",
    css.includes(
        "(pointer: coarse)"
    )
);


/*
|--------------------------------------------------------------------------
| Safe area
|--------------------------------------------------------------------------
*/

teste(
    "carrinho flutuante considera safe area",
    css.includes(
        "env(safe-area-inset-bottom)"
    )
);


/*
|--------------------------------------------------------------------------
| Banner
|--------------------------------------------------------------------------
*/

teste(
    "CTA do banner ocupa largura total no celular",
    css.includes(
        ".banner .botao-claro"
    )
);


/*
|--------------------------------------------------------------------------
| Aviso
|--------------------------------------------------------------------------
*/

teste(
    "aviso possui título semanticamente identificado",
    html.includes(
        'id="titulo-aviso-funcionamento"'
    ) &&
    html.includes(
        'aria-labelledby="titulo-aviso-funcionamento"'
    )
);


teste(
    "aviso não possui mais container interno",
    !/<section class="aviso-funcionamento"[^>]*>\s*<div class="container">/m.test(
        html
    )
);


/*
|--------------------------------------------------------------------------
| Cache
|--------------------------------------------------------------------------
*/

teste(
    "versão do catalogo.js foi atualizada",
    html.includes(
        "catalogo.js?v=20260809-1"
    )
);


/*
|--------------------------------------------------------------------------
| Viewport
|--------------------------------------------------------------------------
*/

teste(
    "viewport suporta safe area",
    html.includes(
        "viewport-fit=cover"
    )
);


/*
|--------------------------------------------------------------------------
| Resultado
|--------------------------------------------------------------------------
*/

console.log(
    "\nResultado: " +
    passou +
    " passou / " +
    falhou +
    " falhou."
);


process.exit(
    falhou
        ? 1
        : 0
);