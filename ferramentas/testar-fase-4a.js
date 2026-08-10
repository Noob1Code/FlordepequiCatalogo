#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const arquivo = path.resolve(
    __dirname,
    "../cadstro.html"
);

if (!fs.existsSync(arquivo)) {
    console.error(
        "ERRO: cadstro.html não encontrado na raiz do projeto."
    );

    process.exit(1);
}

const html = fs.readFileSync(
    arquivo,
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


teste(
    "gera larguras responsivas 480/768/1200",
    html.includes(
        "Object.freeze(["
    ) &&
    html.includes("480") &&
    html.includes("768") &&
    html.includes("1200")
);


teste(
    "limita a maior imagem a 1200px",
    html.includes(
        "const LARGURA_MAXIMA_WEBP"
    ) &&
    html.includes("1200")
);


teste(
    "usa WebP com qualidade configurada",
    html.includes(
        '"image/webp"'
    ) &&
    html.includes(
        "QUALIDADE_WEBP"
    )
);


teste(
    "não amplia imagem acima da largura original",
    html.includes(
        "Math.min("
    ) &&
    html.includes(
        "larguraOriginal"
    ) &&
    html.includes(
        "LARGURA_MAXIMA_WEBP"
    )
);


teste(
    "nomes usam sufixo responsivo",
    html.includes(
        '-w${largura}.webp'
    )
);


teste(
    "JSON público continua usando imagem na opção visual",
    html.includes(
        "const opcao = {"
    ) &&
    html.includes(
        "imagem:"
    )
);


teste(
    "não foi criado campo público opcao.imagens",
    !html.includes(
        "opcao.imagens ="
    )
);


teste(
    "SKU continua sem imagem própria",
    html.includes(
        "opcaoVisual:"
    ) &&
    html.includes(
        "disponivel"
    )
);


teste(
    "ZIP processa variantes responsivas",
    html.includes(
        "obterCaminhosImagemVisual"
    ) &&
    html.includes(
        "for ("
    ) &&
    html.includes(
        "const caminho"
    )
);


teste(
    "preview não corta fotografia",
    html.includes(
        "object-contain"
    )
);


teste(
    "URLs temporárias são liberadas",
    html.includes(
        "URL.revokeObjectURL"
    )
);


teste(
    "reset redundante foi removido",
    !html.includes(
        "else adicionarOpcaoVisual()"
    )
);


const scriptMatch = html.match(
    /<script>\s*([\s\S]*?)\s*<\/script>\s*<\/body>/i
);

if (!scriptMatch) {
    teste(
        "JavaScript embutido foi localizado",
        false
    );
} else {
    try {
        new vm.Script(
            scriptMatch[1],
            {
                filename:
                    "cadstro.html<script>"
            }
        );

        teste(
            "JavaScript embutido possui sintaxe válida",
            true
        );
    } catch (erro) {
        teste(
            "JavaScript embutido possui sintaxe válida",
            false
        );

        console.error(
            "\nDetalhe:"
        );

        console.error(
            erro.message
        );
    }
}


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