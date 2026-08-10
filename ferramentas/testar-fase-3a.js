#!/usr/bin/env node
"use strict";

const fs =
    require("fs");

const path =
    require("path");

const vm =
    require("vm");


const arquivoJs =
    path.resolve(
        __dirname,
        "../catalogo/js/catalogo.js"
    );

const arquivoCss =
    path.resolve(
        __dirname,
        "../catalogo/css/estilo.css"
    );


const js =
    fs.readFileSync(
        arquivoJs,
        "utf8"
    );

const css =
    fs.readFileSync(
        arquivoCss,
        "utf8"
    );


let passou = 0;
let falhou = 0;


function teste(
    nome,
    condicao
) {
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
| JavaScript
|--------------------------------------------------------------------------
*/

teste(
    "existem botões para opções visuais",
    js.includes(
        "function criarBotoesOpcoesVisuais("
    )
);


teste(
    "existe renderização visual dos tamanhos",
    js.includes(
        "function renderizarBotoesTamanho("
    )
);


teste(
    "opção visual usa aria-pressed",
    js.includes(
        'aria-pressed="'
    )
);


teste(
    "card controla opção visual ativa",
    js.includes(
        "data-opcao-visual-ativa"
    )
);


teste(
    "card controla tamanho ativo",
    js.includes(
        "data-tamanho-ativo"
    )
);


teste(
    "card possui controle de quantidade menos",
    js.includes(
        "quantidade-card-menos"
    )
);


teste(
    "card possui controle de quantidade mais",
    js.includes(
        "quantidade-card-mais"
    )
);


teste(
    "SKU continua sendo enviado ao carrinho",
    js.includes(
        "sku:"
    ) &&
    js.includes(
        "variacao.sku"
    )
);


teste(
    "imagem continua sendo resolvida pela opção visual",
    js.includes(
        "obterImagemProduto("
    ) &&
    js.includes(
        "opcao.imagem"
    )
);


/*
|--------------------------------------------------------------------------
| CSS
|--------------------------------------------------------------------------
*/

teste(
    "CSS possui botão de opção visual",
    css.includes(
        ".botao-variacao-visual"
    )
);


teste(
    "CSS possui botão de tamanho",
    css.includes(
        ".botao-tamanho"
    )
);


teste(
    "CSS possui controle de quantidade do card",
    css.includes(
        ".quantidade-card"
    )
);


teste(
    "CSS possui estado visual ativo",
    css.includes(
        ".botao-tamanho.ativo"
    ) &&
    css.includes(
        ".botao-variacao-visual.ativo"
    )
);


teste(
    "CSS possui focus-visible",
    css.includes(
        ":focus-visible"
    )
);


/*
|--------------------------------------------------------------------------
| Sintaxe JavaScript
|--------------------------------------------------------------------------
*/

try {

    new vm.Script(
        js,
        {
            filename:
                "catalogo.js"
        }
    );


    teste(
        "catalogo.js possui sintaxe válida",
        true
    );

} catch (erro) {

    teste(
        "catalogo.js possui sintaxe válida",
        false
    );


    console.error(
        "\nErro de sintaxe:"
    );


    console.error(
        erro.message
    );
}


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