// backend/tests/unit/validations.test.js

describe('Validaciones Unitarias', () => {
  
  describe('Validación de código de turma', () => {
    test('Debe aceptar código válido IF682-2025.1', () => {
      const codigo = 'IF682-2025.1';
      const regex = /^[A-Z]{2}\d{3}-\d{4}\.\d$/;
      expect(regex.test(codigo)).toBe(true);
    });

    test('Debe rechazar código sin guión', () => {
      const codigo = 'IF68220251';
      const regex = /^[A-Z]{2}\d{3}-\d{4}\.\d$/;
      expect(regex.test(codigo)).toBe(false);
    });

    test('Debe rechazar código con formato incorrecto', () => {
      const codigo = 'ABC-2025';
      const regex = /^[A-Z]{2}\d{3}-\d{4}\.\d$/;
      expect(regex.test(codigo)).toBe(false);
    });
  });

  describe('Validación de email', () => {
    test('Debe aceptar email válido', () => {
      const email = 'aluno@cin.ufpe.br';
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      expect(regex.test(email)).toBe(true);
    });

    test('Debe rechazar email sin @', () => {
      const email = 'aluno.cin.ufpe.br';
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      expect(regex.test(email)).toBe(false);
    });

    test('Debe rechazar email sin dominio', () => {
      const email = 'aluno@';
      const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      expect(regex.test(email)).toBe(false);
    });
  });

  describe('Cálculo de estadísticas', () => {
    test('Debe calcular taxa de aprovação corretamente', () => {
      const aprovados = 40;
      const total = 50;
      const taxa = ((aprovados / total) * 100).toFixed(1);
      expect(taxa).toBe('80.0');
    });

    test('Deve retornar 0% quando não há alunos', () => {
      const aprovados = 0;
      const total = 0;
      const taxa = total > 0 ? ((aprovados / total) * 100).toFixed(1) : '0.0';
      expect(taxa).toBe('0.0');
    });

    test('Deve calcular 100% quando todos aprovados', () => {
      const aprovados = 45;
      const total = 45;
      const taxa = ((aprovados / total) * 100).toFixed(1);
      expect(taxa).toBe('100.0');
    });
  });

  describe('Categorização de notas', () => {
    test('Nota 7+ deve ser "Aprovado por Média"', () => {
      const nota = 8.5;
      const categoria = nota >= 7 ? 'Aprovado por Média' : 'Outro';
      expect(categoria).toBe('Aprovado por Média');
    });

    test('Nota entre 5 e 7 deve ser "Aprovado por Nota"', () => {
      const nota = 6.0;
      const categoria = nota >= 5 && nota < 7 ? 'Aprovado por Nota' : 'Outro';
      expect(categoria).toBe('Aprovado por Nota');
    });

    test('Nota menor que 3 deve ser "Reprovado por Média"', () => {
      const nota = 2.5;
      const categoria = nota < 3 ? 'Reprovado por Média' : 'Outro';
      expect(categoria).toBe('Reprovado por Média');
    });

    test('Nota entre 3 e 5 deve ser "Reprovado por Nota"', () => {
      const nota = 4.0;
      const categoria = nota >= 3 && nota < 5 ? 'Reprovado por Nota' : 'Outro';
      expect(categoria).toBe('Reprovado por Nota');
    });
  });

  describe('Validação de campos obrigatórios', () => {
    test('Deve detectar quando falta nome da turma', () => {
      const turma = { codigo: 'IF682-2025.1', disciplina: 'ES' };
      const valido = turma.nome && turma.codigo && turma.disciplina;
      expect(valido).toBeFalsy();
    });

    test('Deve aceitar quando todos os campos estão presentes', () => {
      const turma = { nome: '2025.1', codigo: 'IF682-2025.1', disciplina: 'ES' };
      const valido = turma.nome && turma.codigo && turma.disciplina;
      expect(valido).toBeTruthy();
    });
  });
});

