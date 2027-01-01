// Send only the operator's selected product keyword. Never forward the product story.
export function socialQuery(keyword: string) {
  const query = keyword.normalize('NFKC').trim();
  if (!query || query.length > 60 || /https?:|@|\d{7}|[\r\n]/iu.test(query))
    throw Error('Provide a short non-personal product keyword.');
  return query;
}
