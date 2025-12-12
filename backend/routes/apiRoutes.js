const express = require("express");
const router = express.Router();

router.post("/login", (req, res) => {
    res.json({ message: "Login realizado com sucesso" });
});

router.get("/turmas", (req, res) => {
    res.json({ message: "Lista de turmas" });
});

router.get("/turmas/:id", (req, res) => {
    res.json({ message: `Detalhes da turma ${req.params.id}` });
});

router.post("/turmas/importar", (req, res) => {
    res.json({ message: "Turma importada com sucesso" });
});

router.get("/turmas/:id/estatisticas", (req, res) => {
    res.json({ message: `Estatísticas da turma ${req.params.id}` });
});

router.get("/alunos/:id/estatisticas", (req, res) => {
    res.json({ message: `Estatísticas do aluno ${req.params.id}` });
});

router.get("/logs-importacao", (req, res) => {
    res.json({ message: "Lista de logs de importação" });
});

module.exports = router;
