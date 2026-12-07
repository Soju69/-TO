import { Star } from 'lucide-react'
import { theme } from '../../theme.config'
import { Badge, Card, SectionHead } from './ui'

export function Reviews() {
  const {content,copy,sections} = theme
  return sections.reviews && (content.reviews.length > 0 || content.ratings.length > 0) && <section className="p-section" data-enter aria-labelledby="reviews-title">
      <SectionHead id="reviews-title" title={copy.reviews} />
      <div className="p-button-group">{content.ratings.map(item => <a className="p-button p-secondary" key={item.name} href={item.url}>
        <Star size={17} aria-hidden="true"/>{item.name} · <span data-counter={Number(item.value.replace(',','.')) || undefined}>{item.value}</span>{item.count ? ' · ' + item.count + ' оценок' : ''}
      </a>)}</div>
      <div className="p-proof">{content.reviews.map(item => <Card key={item.name + item.text}>
        {item.photo && <img className="p-avatar" loading="lazy" src={item.photo} alt="" width={52} height={52}/>}
        <h3>{item.name}</h3>{item.rating !== undefined && <Badge>{item.rating} из 5</Badge>}<blockquote>{item.text}</blockquote>
        {item.source && <a className="p-inline-link" href={item.source}>Оригинал отзыва</a>}
      </Card>)}</div>
    </section>
}
