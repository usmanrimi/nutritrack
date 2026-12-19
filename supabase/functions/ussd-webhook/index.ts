// Supabase Edge Function scaffold for future USSD gateway integration
// Requires USSD_WEBHOOK_SECRET, licensed aggregator (e.g. Africa's Talking / Termii),
// and shortcode configuration before deployment.

Deno.serve(async (req: Request) => {
  const secret = Deno.env.get('USSD_WEBHOOK_SECRET')
  if (!secret) {
    return new Response(
      JSON.stringify({
        error: 'USSD gateway is not configured. Set USSD_WEBHOOK_SECRET and connect a licensed provider.',
      }),
      { status: 501, headers: { 'Content-Type': 'application/json' } }
    )
  }

  const provided = req.headers.get('x-ussd-secret')
  if (provided !== secret) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Scaffold menu response (extend with Supabase service-role session handler when live)
  const form = await req.formData().catch(() => null)
  const text = String(form?.get('text') ?? '').trim()

  if (text === '') {
    return new Response(
      'CON Welcome to Nutri-Track\n1. Check Screening Status\n2. Nutrition Information\n3. Health Worker Help',
      { headers: { 'Content-Type': 'text/plain' } }
    )
  }

  return new Response(
    'END Thank you for contacting Nutri-Track. Consult a qualified health professional for clinical assessment.',
    { headers: { 'Content-Type': 'text/plain' } }
  )
})
