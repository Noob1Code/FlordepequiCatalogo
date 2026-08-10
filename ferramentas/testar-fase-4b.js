#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const arquivo = path.resolve(
    __dirname,
    "../catalogo/js/catalogo.js"
);

if (!fs.existsSync(arquivo)) {
    console.error(
        "ERRO: catalogo/js/catalogo.js não encontrado."
    );

    process.exit(1);
}

const codigo = fs.readFileSync(
    arquivo,
    "utf8"
);

const contexto = {
    console,
    URLSearchParams,
    encodeURI,
    encodeURIComponent,
    decodeURIComponent,
    Number,
    Array,
    Set,
    Object,
    String,
    Math,
    JSON,
    parseInt,

    window: {
        addEventListener() { },
        location: {
            search: "",
            href: ""
        },
        fetch: async () => {
            throw new Error(
                "fetch não deve ser executado neste teste."
            );
        },
        setTimeout,
        clearTimeout,
        confirm: () => false
    },

    document: {
        addEventListener() { },
        body: {
            getAttribute: () => ""
        },
        querySelectorAll: () => [],
        getElementById: () => null
    },

    setTimeout,
    clearTimeout
};

contexto.window.window =
    contexto.window;

vm.createContext(contexto);

let passou = 0;
let falhou = 0;


function teste(nome, funcao) {
    try {
        funcao();

        passou += 1;

        console.log(
            "OK  " + nome
        );
    } catch (erro) {
        falhou += 1;

        console.error(
            "ERRO " + nome
        );

        console.error(
            "     " + erro.message
        );
    }
}


function afirmar(condicao, mensagem) {
    if (!condicao) {
        throw new Error(mensagem);
    }
}


try {
    vm.runInContext(
        codigo,
        contexto,
        {
            filename:
                "catalogo.js"
        }
    );

    teste(
        "catalogo.js pode ser interpretado",
        () => afirmar(
            true,
            ""
        )
    );
} catch (erro) {
    console.error(
        "ERRO ao interpretar catalogo.js"
    );

    console.error(
        erro.message
    );

    process.exit(1);
}


const responsiva1200 =
    vm.runInContext(
        'obterDadosImagemResponsiva(' +
        '"imagens/VESTIDO MAGALI/' +
        'VESTIDO MAGALI ROSA-w1200.webp"' +
        ')',
        contexto
    );


teste(
    "principal 1200 gera 480/768/1200",
    () => {
        afirmar(
            JSON.stringify(
                Array.from(
                    responsiva1200.larguras
                )
            ) ===
            JSON.stringify(
                [480, 768, 1200]
            ),
            "Larguras incorretas: " +
            responsiva1200.larguras
        );
    }
);


teste(
    "imagem responsiva é detectada",
    () => {
        afirmar(
            responsiva1200.responsiva ===
            true,
            "Imagem não foi marcada como responsiva."
        );
    }
);


teste(
    "srcset possui os três descritores",
    () => {
        afirmar(
            responsiva1200.srcset.includes(
                "480w"
            ),
            "480w ausente."
        );

        afirmar(
            responsiva1200.srcset.includes(
                "768w"
            ),
            "768w ausente."
        );

        afirmar(
            responsiva1200.srcset.includes(
                "1200w"
            ),
            "1200w ausente."
        );
    }
);


teste(
    "espaços dos caminhos são codificados",
    () => {
        afirmar(
            responsiva1200.srcset.includes(
                "VESTIDO%20MAGALI"
            ),
            responsiva1200.srcset
        );

        afirmar(
            !responsiva1200.srcset.includes(
                "VESTIDO MAGALI"
            ),
            "Existe espaço literal dentro do srcset."
        );
    }
);


const responsiva1000 =
    vm.runInContext(
        'obterDadosImagemResponsiva(' +
        '"imagens/TESTE/FOTO-w1000.webp"' +
        ')',
        contexto
    );


teste(
    "imagem 1000 gera 480/768/1000",
    () => {
        afirmar(
            JSON.stringify(
                Array.from(
                    responsiva1000.larguras
                )
            ) ===
            JSON.stringify(
                [480, 768, 1000]
            ),
            "Larguras incorretas: " +
            responsiva1000.larguras
        );
    }
);


teste(
    "imagem 1000 não inventa 1200",
    () => {
        afirmar(
            !responsiva1000.srcset.includes(
                "1200w"
            ),
            responsiva1000.srcset
        );
    }
);


const responsiva640 =
    vm.runInContext(
        'obterDadosImagemResponsiva(' +
        '"imagens/TESTE/FOTO-w640.webp"' +
        ')',
        contexto
    );


teste(
    "imagem 640 gera 480/640",
    () => {
        afirmar(
            JSON.stringify(
                Array.from(
                    responsiva640.larguras
                )
            ) ===
            JSON.stringify(
                [480, 640]
            ),
            "Larguras incorretas: " +
            responsiva640.larguras
        );
    }
);


const legada =
    vm.runInContext(
        'obterDadosImagemResponsiva(' +
        '"imagens/TESTE/FOTO ANTIGA.webp"' +
        ')',
        contexto
    );


teste(
    "imagem legada continua sem srcset",
    () => {
        afirmar(
            legada.responsiva ===
            false,
            "Imagem antiga foi considerada responsiva."
        );

        afirmar(
            legada.srcset === "",
            "Imagem antiga recebeu srcset."
        );
    }
);


teste(
    "troca de cor atualiza conjunto responsivo",
    () => {
        afirmar(
            codigo.includes(
                "aplicarImagemResponsiva("
            ),
            "aplicarImagemResponsiva ausente."
        );

        afirmar(
            codigo.includes(
                "SIZES_IMAGEM_CARD"
            ),
            "sizes do card ausente."
        );
    }
);


teste(
    "carrinho usa imagens responsivas",
    () => {
        afirmar(
            codigo.includes(
                "atributosImagemCarrinho"
            ),
            "Carrinho não recebeu atributos responsivos."
        );

        afirmar(
            codigo.includes(
                "SIZES_IMAGEM_CARRINHO"
            ),
            "sizes do carrinho ausente."
        );
    }
);


teste(
    "fallback remove srcset e sizes",
    () => {
        const inicio =
            codigo.indexOf(
                "function configurarFallbackImagem"
            );

        const fim =
            codigo.indexOf(
                "/* ==========================================================================\\n" +
                "   Card do produto",
                inicio
            );

        const bloco =
            codigo.slice(
                inicio,
                fim
            );

        afirmar(
            bloco.includes(
                'removeAttribute("srcset")'
            ),
            "Fallback não remove srcset."
        );

        afirmar(
            bloco.includes(
                'removeAttribute("sizes")'
            ),
            "Fallback não remove sizes."
        );
    }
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