// server.js 

const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const apiRoutes = require("./routes/apiRoutes");


const app = express();
const PORT = 3000;
const JWT_SECRET = 'chave_secreta_sistema_turmas_2025';

// Configuração do multer para upload de arquivos
const upload = multer({ dest: 'uploads/' });

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api", apiRoutes);


// Inicializar banco de dados SQLite
const db = new sqlite3.Database('./database.db', (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco de dados:', err);
  } else {
    console.log('Conectado ao banco de dados SQLite');
    initDatabase();
  }
});

// Criar tabelas
function initDatabase() {
  db.serialize(() => {
    // Tabela de professores
    db.run(`CREATE TABLE IF NOT EXISTS professores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      senha TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Tabela de disciplinas
    db.run(`CREATE TABLE IF NOT EXISTS disciplinas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      codigo TEXT UNIQUE NOT NULL,
      professor_id INTEGER,
      FOREIGN KEY (professor_id) REFERENCES professores(id)
    )`);

    // Tabela de turmas
    db.run(`CREATE TABLE IF NOT EXISTS turmas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      codigo TEXT UNIQUE NOT NULL,
      disciplina_id INTEGER,
      professor_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id),
      FOREIGN KEY (professor_id) REFERENCES professores(id)
    )`);

    // Tabela de alunos
    db.run(`CREATE TABLE IF NOT EXISTS alunos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      login TEXT UNIQUE NOT NULL,
      discord TEXT,
      github TEXT
    )`);

    // Tabela de alunos por turma
    db.run(`CREATE TABLE IF NOT EXISTS turma_alunos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      turma_id INTEGER,
      aluno_id INTEGER,
      FOREIGN KEY (turma_id) REFERENCES turmas(id),
      FOREIGN KEY (aluno_id) REFERENCES alunos(id),
      UNIQUE(turma_id, aluno_id)
    )`);

    // Tabela de histórico de desempenho
    db.run(`CREATE TABLE IF NOT EXISTS historico_desempenho (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      aluno_id INTEGER,
      disciplina_id INTEGER,
      periodo TEXT,
      nota_final REAL,
      status TEXT,
      aprovado_por_media BOOLEAN,
      aprovado_por_nota BOOLEAN,
      reprovado_por_media BOOLEAN,
      reprovado_por_nota BOOLEAN,
      reprovado_por_falta BOOLEAN,
      FOREIGN KEY (aluno_id) REFERENCES alunos(id),
      FOREIGN KEY (disciplina_id) REFERENCES disciplinas(id)
    )`);

    // Tabela de logs de importação
    db.run(`CREATE TABLE IF NOT EXISTS logs_importacao (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      turma_id INTEGER,
      professor_id INTEGER,
      disciplina TEXT,
      acao TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (turma_id) REFERENCES turmas(id),
      FOREIGN KEY (professor_id) REFERENCES professores(id)
    )`);

    // Inserir professor de teste
    const senhaHash = bcrypt.hashSync('123456', 10);
    db.run(`INSERT OR IGNORE INTO professores (nome, email, senha) 
            VALUES ('Professor Teste', 'prof@teste.com', ?)`, [senhaHash]);
  });
}

// Middleware de autenticação
function autenticarToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ erro: 'Token não fornecido' });
  }

  jwt.verify(token, JWT_SECRET, (err, usuario) => {
    if (err) {
      return res.status(403).json({ erro: 'Token inválido' });
    }
    req.usuario = usuario;
    next();
  });
}



// Login do professor
app.post('/api/login', (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha) {
    return res.status(400).json({ erro: 'Email e senha são obrigatórios' });
  }

  db.get('SELECT * FROM professores WHERE email = ?', [email], (err, professor) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro no servidor' });
    }

    if (!professor) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const senhaValida = bcrypt.compareSync(senha, professor.senha);
    if (!senhaValida) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const token = jwt.sign(
      { id: professor.id, email: professor.email, nome: professor.nome },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      sucesso: true,
      token,
      professor: {
        id: professor.id,
        nome: professor.nome,
        email: professor.email
      }
    });
  });
});

// ========== ROTAS DE TURMAS ==========

// Listar todas as turmas do professor
app.get('/api/turmas', autenticarToken, (req, res) => {
  const professorId = req.usuario.id;

  const query = `
    SELECT 
      t.id, t.nome, t.codigo, t.created_at, t.updated_at,
      d.nome as disciplina_nome, d.codigo as disciplina_codigo,
      COUNT(DISTINCT ta.aluno_id) as total_alunos
    FROM turmas t
    LEFT JOIN disciplinas d ON t.disciplina_id = d.id
    LEFT JOIN turma_alunos ta ON t.id = ta.turma_id
    WHERE t.professor_id = ?
    GROUP BY t.id
    ORDER BY t.created_at DESC
  `;

  db.all(query, [professorId], (err, turmas) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar turmas' });
    }
    res.json({ turmas });
  });
});

// Buscar logs de importação
app.get('/api/logs-importacao', autenticarToken, (req, res) => {
  const professorId = req.usuario.id;

  const query = `
    SELECT 
      l.id, l.disciplina, l.acao, l.created_at,
      t.nome as turma_nome, t.codigo as turma_codigo
    FROM logs_importacao l
    LEFT JOIN turmas t ON l.turma_id = t.id
    WHERE l.professor_id = ?
    ORDER BY l.created_at DESC
    LIMIT 50
  `;

  db.all(query, [professorId], (err, logs) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar logs' });
    }
    res.json({ logs });
  });
});

// Detalhes de uma turma específica
app.get('/api/turmas/:id', autenticarToken, (req, res) => {
  const turmaId = req.params.id;
  const professorId = req.usuario.id;

  // Buscar turma
  db.get(
    'SELECT * FROM turmas WHERE id = ? AND professor_id = ?',
    [turmaId, professorId],
    (err, turma) => {
      if (err || !turma) {
        return res.status(404).json({ erro: 'Turma não encontrada' });
      }

      // Buscar alunos da turma com histórico
      const queryAlunos = `
        SELECT 
          a.id, a.nome, a.login, a.discord, a.github,
          COUNT(CASE WHEN hd.status = 'reprovado' AND hd.disciplina_id = ? THEN 1 END) as reprovacoes_disciplina,
          COUNT(CASE WHEN hd.status = 'reprovado' AND hd.disciplina_id != ? THEN 1 END) as reprovacoes_outras,
          AVG(CASE WHEN hd.status = 'aprovado' THEN 100 ELSE 0 END) as indice_aproveitamento
        FROM alunos a
        INNER JOIN turma_alunos ta ON a.id = ta.aluno_id
        LEFT JOIN historico_desempenho hd ON a.id = hd.aluno_id
        WHERE ta.turma_id = ?
        GROUP BY a.id
      `;

      db.all(queryAlunos, [turma.disciplina_id, turma.disciplina_id, turmaId], (err, alunos) => {
        if (err) {
          return res.status(500).json({ erro: 'Erro ao buscar alunos' });
        }

        res.json({
          turma,
          alunos: alunos.map(a => ({
            ...a,
            indice_aproveitamento: Math.round(a.indice_aproveitamento || 0)
          }))
        });
      });
    }
  );
});

// Importar nova turma
app.post('/api/turmas/importar', autenticarToken, upload.single('arquivo'), async (req, res) => {
  const professorId = req.usuario.id;
  const { nomeTurma, codigoTurma, disciplinaNome, disciplinaCodigo } = req.body;

  if (!req.file) {
    return res.status(400).json({ erro: 'Arquivo não enviado' });
  }

  if (!nomeTurma || !codigoTurma || !disciplinaNome) {
    return res.status(400).json({ erro: 'Dados da turma incompletos' });
  }

  try {
    // Verificar se a turma já existe
    const turmaExistente = await new Promise((resolve, reject) => {
      db.get('SELECT * FROM turmas WHERE codigo = ?', [codigoTurma], (err, row) => {
        if (err) reject(err);
        else resolve(row);
      });
    });

    if (turmaExistente && turmaExistente.professor_id !== professorId) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({ erro: 'Apenas o professor dono pode atualizar esta turma' });
    }

    // Processar arquivo CSV
    const alunos = [];
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          alunos.push({
            nome: row.nome || row.Nome,
            login: row.login || row.Login,
            discord: row.discord || row.Discord || '',
            github: row.github || row.Github || row.GitHub || ''
          });
        })
        .on('end', resolve)
        .on('error', reject);
    });

    fs.unlinkSync(req.file.path);

    if (alunos.length === 0) {
      return res.status(400).json({ erro: 'Arquivo vazio ou formato inválido' });
    }

    // Criar ou buscar disciplina
    let disciplinaId = await new Promise((resolve, reject) => {
      db.get('SELECT id FROM disciplinas WHERE codigo = ?', [disciplinaCodigo], (err, row) => {
        if (err) reject(err);
        else if (row) resolve(row.id);
        else {
          db.run(
            'INSERT INTO disciplinas (nome, codigo, professor_id) VALUES (?, ?, ?)',
            [disciplinaNome, disciplinaCodigo, professorId],
            function(err) {
              if (err) reject(err);
              else resolve(this.lastID);
            }
          );
        }
      });
    });

    // Criar ou atualizar turma
    let turmaId;
    if (turmaExistente) {
      turmaId = turmaExistente.id;
      await new Promise((resolve, reject) => {
        db.run(
          'UPDATE turmas SET updated_at = CURRENT_TIMESTAMP WHERE id = ?',
          [turmaId],
          (err) => err ? reject(err) : resolve()
        );
      });
    } else {
      turmaId = await new Promise((resolve, reject) => {
        db.run(
          'INSERT INTO turmas (nome, codigo, disciplina_id, professor_id) VALUES (?, ?, ?, ?)',
          [nomeTurma, codigoTurma, disciplinaId, professorId],
          function(err) {
            if (err) reject(err);
            else resolve(this.lastID);
          }
        );
      });
    }

    // Inserir alunos
    for (const aluno of alunos) {
      let alunoId = await new Promise((resolve, reject) => {
        db.get('SELECT id FROM alunos WHERE login = ?', [aluno.login], (err, row) => {
          if (err) reject(err);
          else if (row) resolve(row.id);
          else {
            db.run(
              'INSERT INTO alunos (nome, login, discord, github) VALUES (?, ?, ?, ?)',
              [aluno.nome, aluno.login, aluno.discord, aluno.github],
              function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
              }
            );
          }
        });
      });

      // Asociar alumno a turma
      await new Promise((resolve, reject) => {
        db.run(
          'INSERT OR IGNORE INTO turma_alunos (turma_id, aluno_id) VALUES (?, ?)',
          [turmaId, alunoId],
          (err) => err ? reject(err) : resolve()
        );
      });

      // Generar histórico de ejemplo
      const statusOptions = ['aprovado', 'reprovado'];
      const status = statusOptions[Math.floor(Math.random() * statusOptions.length)];
      const nota = status === 'aprovado' ? 7 + Math.random() * 3 : Math.random() * 5;

      await new Promise((resolve, reject) => {
        db.run(
          `INSERT INTO historico_desempenho 
          (aluno_id, disciplina_id, periodo, nota_final, status, 
           aprovado_por_media, aprovado_por_nota, reprovado_por_media, reprovado_por_nota, reprovado_por_falta)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            alunoId, disciplinaId, nomeTurma, nota, status,
            nota >= 7 ? 1 : 0,
            nota >= 5 && nota < 7 ? 1 : 0,
            nota < 3 ? 1 : 0,
            nota >= 3 && nota < 5 ? 1 : 0,
            0
          ],
          (err) => err ? reject(err) : resolve()
        );
      });
    }

    // Registrar log
    await new Promise((resolve, reject) => {
      db.run(
        'INSERT INTO logs_importacao (turma_id, professor_id, disciplina, acao) VALUES (?, ?, ?, ?)',
        [turmaId, professorId, disciplinaNome, turmaExistente ? 'Atualização' : 'Importação'],
        (err) => err ? reject(err) : resolve()
      );
    });

    res.json({
      sucesso: true,
      mensagem: `Turma ${turmaExistente ? 'atualizada' : 'importada'} com sucesso!`,
      turmaId,
      totalAlunos: alunos.length
    });

  } catch (erro) {
    console.error('Erro ao importar turma:', erro);
    res.status(500).json({ erro: 'Erro ao processar importação' });
  }
});

// Estatísticas de um alumno
app.get('/api/alunos/:id/estatisticas', autenticarToken, (req, res) => {
  const alunoId = req.params.id;

  const query = `
    SELECT 
      hd.*,
      d.nome as disciplina_nome,
      d.codigo as disciplina_codigo
    FROM historico_desempenho hd
    LEFT JOIN disciplinas d ON hd.disciplina_id = d.id
    WHERE hd.aluno_id = ?
    ORDER BY hd.periodo DESC
  `;

  db.all(query, [alunoId], (err, historico) => {
    if (err) {
      return res.status(500).json({ erro: 'Erro ao buscar estatísticas' });
    }

    // Calcular estatísticas
    const stats = {
      aprovado_por_media: historico.filter(h => h.aprovado_por_media).length,
      aprovado_por_nota: historico.filter(h => h.aprovado_por_nota).length,
      reprovado_por_media: historico.filter(h => h.reprovado_por_media).length,
      reprovado_por_nota: historico.filter(h => h.reprovado_por_nota).length,
      reprovado_por_falta: historico.filter(h => h.reprovado_por_falta).length
    };

    res.json({ historico, estatisticas: stats });
  });
});

// Estatísticas gerais da turma
app.get('/api/turmas/:id/estatisticas', autenticarToken, (req, res) => {
  const turmaId = req.params.id;
  const professorId = req.usuario.id;

  db.get(
    'SELECT disciplina_id FROM turmas WHERE id = ? AND professor_id = ?',
    [turmaId, professorId],
    (err, turma) => {
      if (err || !turma) {
        return res.status(404).json({ erro: 'Turma não encontrada' });
      }

      const query = `
        SELECT 
          COUNT(CASE WHEN hd.aprovado_por_media = 1 THEN 1 END) as aprovado_por_media,
          COUNT(CASE WHEN hd.aprovado_por_nota = 1 THEN 1 END) as aprovado_por_nota,
          COUNT(CASE WHEN hd.reprovado_por_media = 1 THEN 1 END) as reprovado_por_media,
          COUNT(CASE WHEN hd.reprovado_por_nota = 1 THEN 1 END) as reprovado_por_nota,
          COUNT(CASE WHEN hd.reprovado_por_falta = 1 THEN 1 END) as reprovado_por_falta,
          AVG(hd.nota_final) as media_geral
        FROM turma_alunos ta
        INNER JOIN historico_desempenho hd ON ta.aluno_id = hd.aluno_id
        WHERE ta.turma_id = ? AND hd.disciplina_id = ?
      `;

      db.get(query, [turmaId, turma.disciplina_id], (err, stats) => {
        if (err) {
          return res.status(500).json({ erro: 'Erro ao calcular estatísticas' });
        }
        res.json({ estatisticas: stats });
      });
    }
  );
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
  console.log(`Use: prof@teste.com / 123456 para login`);
});