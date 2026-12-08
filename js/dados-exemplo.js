/* Dados de exemplo — serão substituídos pela tabela "animais" do Supabase (Etapa 5). */
const ANIMAIS_EXEMPLO = [
  { id: 1, nome: 'Sardinha', especie: 'cachorro', idade: '3 anos', sexo: 'Macho', vacinado: true, porte: 'Médio', status: 'disponivel',
    descricao: 'Muito sociável e brincalhão. Adora crianças e passeios.',
    foto: 'https://images.unsplash.com/photo-1558788353-f76d92427f16?auto=format&fit=crop&w=900&q=85' },
  { id: 2, nome: 'Julião', especie: 'cachorro', idade: '4 meses', sexo: 'Macho', vacinado: true, porte: 'Pequeno', status: 'disponivel',
    descricao: 'Filhote curioso e cheio de energia, ainda em fase de adestramento.',
    foto: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=900&q=85' },
  { id: 3, nome: 'Matias', especie: 'cachorro', idade: '3 anos', sexo: 'Macho', vacinado: true, porte: 'Médio', status: 'disponivel',
    descricao: 'Tranquilo e carinhoso, ideal para quem busca um companheiro calmo.',
    foto: 'https://images.unsplash.com/photo-1568572933382-74d440642117?auto=format&fit=crop&w=900&q=85' },
  { id: 4, nome: 'Percy', especie: 'cachorro', idade: '2 anos', sexo: 'Macho', vacinado: true, porte: 'Médio', status: 'em_processo',
    descricao: 'Atento e leal, se adapta bem a espaços com quintal.',
    foto: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=900&q=85' },
  { id: 5, nome: 'Mingau', especie: 'gato', idade: '1 ano', sexo: 'Macho', vacinado: true, porte: 'Pequeno', status: 'disponivel',
    descricao: 'Gato dócil que adora colo e se dá bem com outros gatos.',
    foto: 'https://images.unsplash.com/photo-1574158622682-e40e69881006?auto=format&fit=crop&w=900&q=85' },
  { id: 6, nome: 'Luna', especie: 'gato', idade: '2 anos', sexo: 'Fêmea', vacinado: true, porte: 'Pequeno', status: 'disponivel',
    descricao: 'Independente e carinhosa, já castrada.',
    foto: 'https://images.unsplash.com/photo-1513360371669-4adf3dd7dff8?auto=format&fit=crop&w=900&q=85' },
  { id: 7, nome: 'Trovão', especie: 'cavalo', idade: '8 anos', sexo: 'Macho', vacinado: true, porte: 'Grande', status: 'disponivel',
    descricao: 'Cavalo resgatado, manso e já recuperado. Precisa de espaço adequado.',
    foto: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&w=900&q=85' },
  { id: 8, nome: 'Estrela', especie: 'cavalo', idade: '6 anos', sexo: 'Fêmea', vacinado: false, porte: 'Grande', status: 'disponivel',
    descricao: 'Égua em recuperação, dócil e acostumada ao manejo.',
    foto: 'https://images.unsplash.com/photo-1551884831-bbf3cdc6469e?auto=format&fit=crop&w=900&q=85' }
];

const ROTULOS_ESPECIE = { cachorro: 'Cachorros', gato: 'Gatos', cavalo: 'Cavalos', outro: 'Outros' };
const EMOJI_ESPECIE = { cachorro: '🐶', gato: '🐱', cavalo: '🐴', outro: '🐾' };
const ROTULOS_STATUS = {
  disponivel: ['Disponível', 'chip-verde'],
  em_processo: ['Em processo de adoção', 'chip-laranja'],
  adotado: ['Adotado', 'chip-cinza'],
  em_tratamento: ['Em tratamento', 'chip-laranja'],
  arquivado: ['Arquivado', 'chip-cinza']
};
