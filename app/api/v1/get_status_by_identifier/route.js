import { createClient } from "@/lib/supabase/server";

// CORS headers
const corsHeaders = {
  "Access-Control-Allow-Origin": "*", // Allow all origins, or specify "https://jmfcpallc.com" for specific domain
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// Handle preflight requests
export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: corsHeaders,
  });
}

export async function GET(request) {
  const url = new URL(request.url);
  const subdomain = url.searchParams.get("subdomain");
  const return_year = url.searchParams.get("return_year");
  const identifier = url.searchParams.get("identifier");

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_status_by_identifier", {
      subdomain: subdomain,
      return_year: return_year,
      four_digit_number: identifier,
    });

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { 
          status: 400, 
          headers: { 
            "Content-Type": "application/json",
            ...corsHeaders,
          }
        }
      );
    }

    // Opt-in richer response for the widget's progress tracker. The default
    // response stays the bare status string so existing embeds keep working.
    if (url.searchParams.get("format") === "json") {
      const args = {
        subdomain: subdomain,
        return_year: Number(return_year),
        four_digit_number: identifier,
      };
      const [{ data: sortOrder }, { data: returnsAhead }] = await Promise.all([
        supabase.rpc("get_status_sort_order", args),
        supabase.rpc("get_returns_ahead", args),
      ]);
      return new Response(JSON.stringify({ status: data, sort_order: sortOrder ?? null, returns_ahead: returnsAhead ?? null }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      });
    }

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 
        "Content-Type": "application/json",
        ...corsHeaders,
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Unexpected error occurred" }),
      { 
        status: 500, 
        headers: { 
          "Content-Type": "application/json",
          ...corsHeaders,
        }
      }
    );
  }
}
