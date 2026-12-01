// Author: Jiaqi LI
export default function themeTimezone(_request, context) {
  const timezone = context?.geo?.timezone;
  return new Response(JSON.stringify({timezone:typeof timezone === 'string' ? timezone : null}), {
    headers: {
      'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'private, no-store'
    }
  });
}

export const config = {
  path:'/api/theme-timezone'
};
