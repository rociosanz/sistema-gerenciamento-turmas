
const request = require('supertest');
const app = require('../../server'); 

describe('API de Autenticação', () => {
  
  test('POST /api/login - Deve autenticar com credenciais válidas', async () => {
    const response = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('sucesso', true);
    expect(response.body).toHaveProperty('token');
    expect(response.body.professor).toHaveProperty('email', 'prof@teste.com');
  });

  test('POST /api/login - Deve rejeitar credenciais inválidas', async () => {
    const response = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: 'senha_errada'
      });

    expect(response.status).toBe(401);
    expect(response.body).toHaveProperty('erro');
  });

  test('POST /api/login - Deve exigir email e senha', async () => {
    const response = await request(app)
      .post('/api/login')
      .send({});

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('erro');
  });
});

describe('API de Turmas', () => {
  let token;

  beforeAll(async () => {
    // Obter token de autenticação
    const loginResponse = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });
    
    token = loginResponse.body.token;
  });

  test('GET /api/turmas - Deve listar turmas do professor autenticado', async () => {
    const response = await request(app)
      .get('/api/turmas')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('turmas');
    expect(Array.isArray(response.body.turmas)).toBe(true);
  });

  test('GET /api/turmas - Deve rejeitar sem token', async () => {
    const response = await request(app)
      .get('/api/turmas');

    expect(response.status).toBe(401);
  });

  test('POST /api/turmas/importar - Deve exigir arquivo', async () => {
    const response = await request(app)
      .post('/api/turmas/importar')
      .set('Authorization', `Bearer ${token}`)
      .field('nomeTurma', '2025.1')
      .field('codigoTurma', 'TEST-2025.1')
      .field('disciplinaNome', 'Teste')
      .field('disciplinaCodigo', 'TEST');

    expect(response.status).toBe(400);
    expect(response.body.erro).toContain('Arquivo não enviado');
  });
});

describe('Validações de Importação', () => {
  let token;

  beforeAll(async () => {
    const loginResponse = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });
    
    token = loginResponse.body.token;
  });

  test('Deve validar campos obrigatórios', async () => {
    const response = await request(app)
      .post('/api/turmas/importar')
      .set('Authorization', `Bearer ${token}`)
      .field('nomeTurma', '2025.1');
    // Faltando outros campos

    expect(response.status).toBe(400);
  });

  test('Deve prevenir importação duplicada', async () => {
    // Criar arquivo CSV de teste
    const csvContent = 'nome,login,discord,github\nTeste,teste@teste.com,teste#123,github.com/teste';
    const csvBuffer = Buffer.from(csvContent);

    // Primeira importação
    const response1 = await request(app)
      .post('/api/turmas/importar')
      .set('Authorization', `Bearer ${token}`)
      .field('nomeTurma', 'Turma Única')
      .field('codigoTurma', 'UNICA-2025')
      .field('disciplinaNome', 'Disciplina Teste')
      .field('disciplinaCodigo', 'DTESTE')
      .attach('arquivo', csvBuffer, 'teste.csv');

    expect([200, 201]).toContain(response1.status);

    // Segunda importação (deve falhar)
    const response2 = await request(app)
      .post('/api/turmas/importar')
      .set('Authorization', `Bearer ${token}`)
      .field('nomeTurma', 'Turma Única')
      .field('codigoTurma', 'UNICA-2025')
      .field('disciplinaNome', 'Disciplina Teste')
      .field('disciplinaCodigo', 'DTESTE')
      .attach('arquivo', csvBuffer, 'teste.csv');

    expect(response2.status).toBe(403);
    expect(response2.body.erro).toContain('professor dono');
  });
});

describe('API de Estatísticas', () => {
  let token;

  beforeAll(async () => {
    const loginResponse = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });
    
    token = loginResponse.body.token;
  });

  test('GET /api/alunos/:id/estatisticas - Deve retornar estatísticas do aluno', async () => {
    const response = await request(app)
      .get('/api/alunos/1/estatisticas')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('historico');
    expect(response.body).toHaveProperty('estatisticas');
  });

  test('GET /api/turmas/:id/estatisticas - Deve retornar estatísticas da turma', async () => {
    const response = await request(app)
      .get('/api/turmas/1/estatisticas')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('estatisticas');
  });
});

describe('Logs de Importação', () => {
  let token;

  beforeAll(async () => {
    const loginResponse = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });
    
    token = loginResponse.body.token;
  });

  test('GET /api/logs-importacao - Deve listar logs', async () => {
    const response = await request(app)
      .get('/api/logs-importacao')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('logs');
    expect(Array.isArray(response.body.logs)).toBe(true);
  });

  test('Logs devem conter informações completas', async () => {
    const response = await request(app)
      .get('/api/logs-importacao')
      .set('Authorization', `Bearer ${token}`);

    if (response.body.logs.length > 0) {
      const log = response.body.logs[0];
      expect(log).toHaveProperty('turma_nome');
      expect(log).toHaveProperty('disciplina');
      expect(log).toHaveProperty('acao');
      expect(log).toHaveProperty('created_at');
    }
  });
});

// Testes de integração
describe('Fluxo Completo - Importação e Visualização', () => {
  let token;
  let turmaId;

  beforeAll(async () => {
    const loginResponse = await request(app)
      .post('/api/login')
      .send({
        email: 'prof@teste.com',
        senha: '123456'
      });
    
    token = loginResponse.body.token;
  });

  test('Fluxo: Login → Importar → Visualizar → Estatísticas', async () => {
    // 1. Login já feito no beforeAll

    // 2. Importar turma
    const csvContent = 'nome,login,discord,github\nAluno Teste,aluno@teste.com,aluno#123,github.com/aluno';
    const csvBuffer = Buffer.from(csvContent);

    const importResponse = await request(app)
      .post('/api/turmas/importar')
      .set('Authorization', `Bearer ${token}`)
      .field('nomeTurma', 'Turma Teste Completa')
      .field('codigoTurma', 'TESTE-COMP-2025')
      .field('disciplinaNome', 'Disciplina Completa')
      .field('disciplinaCodigo', 'DCOMP')
      .attach('arquivo', csvBuffer, 'teste.csv');

    expect([200, 201]).toContain(importResponse.status);
    turmaId = importResponse.body.turmaId;

    // 3. Listar turmas
    const listResponse = await request(app)
      .get('/api/turmas')
      .set('Authorization', `Bearer ${token}`);

    expect(listResponse.status).toBe(200);
    const turmaImportada = listResponse.body.turmas.find(t => t.id === turmaId);
    expect(turmaImportada).toBeDefined();

    // 4. Ver detalhes da turma
    const detailsResponse = await request(app)
      .get(`/api/turmas/${turmaId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(detailsResponse.status).toBe(200);
    expect(detailsResponse.body.turma).toBeDefined();
    expect(detailsResponse.body.alunos).toBeDefined();

    // 5. Ver estatísticas
    const statsResponse = await request(app)
      .get(`/api/turmas/${turmaId}/estatisticas`)
      .set('Authorization', `Bearer ${token}`);

    expect(statsResponse.status).toBe(200);
    expect(statsResponse.body.estatisticas).toBeDefined();
  });
});

module.exports = {
  // Exportar para uso em outros testes se necessário
};

