import { Row } from './data'
export const food = [
  'Ingredients',
  'Allergens',
  'Nutrition',
  'Shelf life',
  'Storage instructions',
  'Specifications',
  'model',
]
export function DetailFields({ item }: { item: Row }) {
  return (
    <>
      {food.map((name) => (
        <label key={name}>
          {name === 'model' ? 'GLB model URL' : name}
          <textarea name={'detail.' + name} defaultValue={item.details?.[name]} />
        </label>
      ))}
    </>
  )
}
export function relation(tab: string, key: string, db: Row) {
  const target: Record<string, string> = {
    product_id: 'products',
    pack_id: 'pack_sizes',
    flavour_id: 'flavours',
    category_id: 'categories',
    variant_id: 'product_variants',
    order_id: 'orders',
    enquiry_id: 'wholesale_enquiries',
  }
  const rows: Row[] = db[target[key]]?.rows || []
  return rows.map((r) => {
    let name = r.name || r.email || r.data?.['Business Name']
    if (key === 'variant_id')
      name =
        db.products.rows.find((x: Row) => x.id === r.product_id)?.name +
        ' · ' +
        db.pack_sizes.rows.find((x: Row) => x.id === r.pack_id)?.name
    return { value: r.id, label: '#' + r.id + ' ' + name }
  })
}
