import { LeadStatus } from '../types/lead';

export const STATUS_STYLE_MAP: Record<
  LeadStatus,
  { bg: string; text: string; border: string; dot: string; barColor: string }
> = {
  Interested: {
    bg: 'bg-biz-yellow-soft',
    text: 'text-[#6B540A]',
    border: 'border-[#EDD98A]',
    dot: 'bg-[#D9A71B]',
    barColor: '#E8BD38',
  },
  Contacted: {
    bg: 'bg-biz-blue',
    text: 'text-biz-blue-ink',
    border: 'border-[#BDD3E4]',
    dot: 'bg-[#467CA5]',
    barColor: '#7AA3C4',
  },
  Responded: {
    bg: 'bg-biz-lavender',
    text: 'text-biz-lavender-ink',
    border: 'border-[#CEC4E8]',
    dot: 'bg-[#6F5AA8]',
    barColor: '#9C8BC9',
  },
  'Onboarding Requested': {
    bg: 'bg-biz-beige',
    text: 'text-biz-beige-ink',
    border: 'border-[#D9CCB8]',
    dot: 'bg-[#8E7654]',
    barColor: '#C4B196',
  },
  Converted: {
    bg: 'bg-[#E4EFE8]',
    text: 'text-[#25543A]',
    border: 'border-[#BED7C7]',
    dot: 'bg-[#2F7A52]',
    barColor: '#5B9A76',
  },
  Paused: {
    bg: 'bg-[#EFECE8]',
    text: 'text-[#5C554C]',
    border: 'border-[#DDD7CF]',
    dot: 'bg-[#8A8073]',
    barColor: '#B5ADA3',
  },
  Lost: {
    bg: 'bg-[#F3EAEA]',
    text: 'text-[#6E3B3B]',
    border: 'border-[#E2CECE]',
    dot: 'bg-[#A15656]',
    barColor: '#C78A8A',
  },
  'Opted Out': {
    bg: 'bg-[#292929]',
    text: 'text-white',
    border: 'border-[#292929]',
    dot: 'bg-[#F5D66B]',
    barColor: '#4A4A4A',
  },
};
