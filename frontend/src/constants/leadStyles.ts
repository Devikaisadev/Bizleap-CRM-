import { LeadStatus } from '../types/lead';

export const STATUS_STYLE_MAP: Record<
  LeadStatus,
  { bg: string; text: string; border: string; dot: string; barColor: string }
> = {
  Interested: {
    bg: 'bg-[#F2FBE2]',
    text: 'text-[#213B0C]',
    border: 'border-[#CBEB8E]',
    dot: 'bg-[#73A923]',
    barColor: '#DAF4AA',
  },
  Contacted: {
    bg: 'bg-[#E4F6F4]',
    text: 'text-[#16524B]',
    border: 'border-[#96D8D0]',
    dot: 'bg-[#2C9A8E]',
    barColor: '#96D8D0',
  },
  Responded: {
    bg: 'bg-[#E9F2F3]',
    text: 'text-[#122022]',
    border: 'border-[#B9CED1]',
    dot: 'bg-[#356369]',
    barColor: '#5B8F96',
  },
  'Onboarding Requested': {
    bg: 'bg-[#FDF0F1]',
    text: 'text-[#742C34]',
    border: 'border-[#F1B4B9]',
    dot: 'bg-[#D66C76]',
    barColor: '#F1B4B9',
  },
  Converted: {
    bg: 'bg-[#DAF4AA]',
    text: 'text-[#122022]',
    border: 'border-[#B6DE72]',
    dot: 'bg-[#2E6B1E]',
    barColor: '#8ED154',
  },
  Paused: {
    bg: 'bg-[#EFF2F3]',
    text: 'text-[#4B585A]',
    border: 'border-[#D5DCE0]',
    dot: 'bg-[#7B8A8D]',
    barColor: '#B8C4C7',
  },
  Lost: {
    bg: 'bg-[#FCEBED]',
    text: 'text-[#7D2B35]',
    border: 'border-[#F1B4B9]',
    dot: 'bg-[#C24D59]',
    barColor: '#E38891',
  },
  'Opted Out': {
    bg: 'bg-[#122022]',
    text: 'text-white',
    border: 'border-[#122022]',
    dot: 'bg-[#DAF4AA]',
    barColor: '#122022',
  },
};
