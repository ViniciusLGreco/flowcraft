import type { JourneyDocument } from '../journey/document'

export function createAppointmentExample(): JourneyDocument {
  return {
    format: 'flowcraft.journey',
    schemaVersion: 1,
    id: 'remarcacao',
    title: 'Remarcação de atendimento',
    description: 'Revisar caminhos de sucesso, retorno e desistência.',
    nodes: [
      { id: 'start', type: 'start', title: 'Pedir remarcação', position: { x: 32, y: 75 }, description: 'A pessoa escolhe alterar o horário de um atendimento existente.' },
      { id: 'consult', type: 'step', title: 'Consultar agenda', position: { x: 304, y: 75 }, description: 'O serviço mostra os horários da data selecionada.' },
      { id: 'availability', type: 'decision', title: 'Há horário disponível?', position: { x: 572, y: 75 }, description: 'A agenda retornou pelo menos um horário para a data selecionada?' },
      { id: 'choose', type: 'step', title: 'Escolher novo horário', position: { x: 304, y: 217 } },
      { id: 'retry', type: 'decision', title: 'Tentar outra data?', position: { x: 572, y: 217 } },
      { id: 'rescheduled', type: 'end', title: 'Atendimento remarcado', position: { x: 304, y: 366 } },
      { id: 'kept', type: 'end', title: 'Horário mantido', position: { x: 572, y: 366 } },
      { id: 'sms', type: 'end', title: 'Notificação enviada', position: { x: 32, y: 366 } },
    ],
    edges: [
      { id: 'enter', source: 'start', target: 'consult' },
      { id: 'inspect', source: 'consult', target: 'availability' },
      { id: 'yes', source: 'availability', target: 'choose', label: 'Sim' },
      { id: 'no', source: 'availability', target: 'retry', label: 'Não' },
      { id: 'finish', source: 'choose', target: 'rescheduled' },
      { id: 'keep', source: 'retry', target: 'kept', label: 'Manter' },
      { id: 'return', source: 'retry', target: 'consult', label: 'Outra data' },
    ],
  }
}
