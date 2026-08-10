#!/usr/bin/env node
"use strict";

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


/* ==========================================================
   TESTES
   ========================================================== */

teste(
    "CSS da Fase 3C foi adicionado",
    css.includes(
        "FASE 3C"
    )
);


teste(
    "banner desktop foi compactado",
    css.includes(
        "padding: 44px 0"
    )
);


teste(
    "banner mobile possui configuração específica",
    css.includes(
        "@media (max-width: 639px)"
    ) &&
    css.includes(
        "28px"
    )
);


teste(
    "carrinho flutuante é removido em tablet/mobile",
    css.includes(
        "@media (max-width: 899px)"
    ) &&
    css.includes(
        ".carrinho-flutuante"
    ) &&
    css.includes(
        "display: none"
    )
);


teste(
    "acesso ao pedido permanece no cabeçalho mobile",
    css.includes(
        ".menu-link:last-child"
    )
);


teste(
    "status do catálogo ganhou tratamento visual",
    css.includes(
        ".status-catalogo"
    ) &&
    css.includes(
        "width: fit-content"
    )
);


teste(
    "configuração do produto possui separador visual",
    css.includes(
        ".produto-configuracao::before"
    )
);


teste(
    "filtros possuem refinamento visual",
    css.includes(
        ".campo-filtro input:hover"
    )
);


teste(
    "CSS possui refinamento específico para 430px",
    css.includes(
        "@media (min-width: 430px)"
    )
);


teste(
    "CSS possui ajuste para telas muito estreitas",
    css.includes(
        "@media (max-width: 360px)"
    )
);


teste(
    "CSS está versionado no HTML",
    html.includes(
        "css/estilo.css?v=20260809-2"
    )
);


teste(
    "JavaScript continua carregado",
    html.includes(
        "js/catalogo.js"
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
    falhou
        ? 1
        : 0
);