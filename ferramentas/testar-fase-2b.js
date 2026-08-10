#!/usr/bin/env node
"use strict";

/*
|--------------------------------------------------------------------------
| Flor de Pequi - Testes estáticos da Fase 2B
|--------------------------------------------------------------------------
|
| Uso:
|
|   node ferramentas/testar-fase-2b.js
|
| Esse teste não abre navegador.
|
| Ele verifica se catalogo.js possui os pontos necessários para trabalhar
| com o novo produtos.json.
|
|--------------------------------------------------------------------------
*/

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const arquivo = path.resolve(
    __dirname,
    "../catalogo/js/catalogo.js"
);

if (
    !fs.existsSync(
        arquivo
    )
) {
    console.error(
        "ERRO: catalogo/js/catalogo.js não encontrado."
    );

    process.exit(1);
}

const codigo =
    fs.readFileSync(
        arquivo,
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
| TESTE 1
|--------------------------------------------------------------------------
*/

teste(
    "catalogo.js usa opcoesVisuais",
    codigo.includes(
        "produto.opcoesVisuais"
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 2
|--------------------------------------------------------------------------
*/

teste(
    "catálogo resolve opção visual por id",
    codigo.includes(
        "function obterOpcaoVisual("
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 3
|--------------------------------------------------------------------------
*/

teste(
    "variações usam opcaoVisual",
    codigo.includes(
        "variacao.opcaoVisual"
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 4
|--------------------------------------------------------------------------
*/

teste(
    "SKU é transportado ao adicionar ao carrinho",
    codigo.includes(
        "sku:"
    ) &&
    codigo.includes(
        "variacao.sku"
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 5
|--------------------------------------------------------------------------
*/

teste(
    "chave do carrinho prioriza SKU",
    codigo.includes(
        'return "sku__" + sku'
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 6
|--------------------------------------------------------------------------
*/

teste(
    "SKU aparece no carrinho",
    codigo.includes(
        '"SKU: "'
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 7
|--------------------------------------------------------------------------
*/

teste(
    "SKU entra na mensagem do atendimento",
    codigo.includes(
        'linhas.push("SKU: " + item.sku)'
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 8
|--------------------------------------------------------------------------
*/

teste(
    "disponibilidade das variações é respeitada",
    codigo.includes(
        "variacao.disponivel === false"
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 9
|--------------------------------------------------------------------------
*/

teste(
    "imagem é resolvida pela opção visual",
    codigo.includes(
        "opcao.imagem"
    ) &&
    codigo.includes(
        "obterOpcaoVisual("
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 10
|--------------------------------------------------------------------------
*/

teste(
    "tamanhos são recalculados ao trocar opção visual",
    codigo.includes(
        "function atualizarSelectTamanhos("
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 11
|--------------------------------------------------------------------------
*/

teste(
    "variação selecionada depende de opção visual e tamanho",
    codigo.includes(
        "function obterVariacaoSelecionada("
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 12
|--------------------------------------------------------------------------
*/

teste(
    "tipo da opção visual é levado ao carrinho",
    codigo.includes(
        "tipo:"
    ) &&
    codigo.includes(
        'opcao.tipo || ""'
    )
);

/*
|--------------------------------------------------------------------------
| TESTE 13
|--------------------------------------------------------------------------
| Verifica se o arquivo inteiro possui sintaxe JavaScript válida.
|--------------------------------------------------------------------------
*/

try {
    new vm.Script(
        codigo,
        {
            filename:
                "catalogo.js"
        }
    );

    teste(
        "catalogo.js possui sintaxe JavaScript válida",
        true
    );
} catch (erro) {
    teste(
        "catalogo.js possui sintaxe JavaScript válida",
        false
    );

    console.error(
        "\nDetalhe do erro de sintaxe:"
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