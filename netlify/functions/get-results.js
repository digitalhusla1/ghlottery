async function resolveFetch() {
  try {
    const pkg = await import("node-fetch");
    return pkg.default;
  } catch {
    if (typeof fetch === "function") {
      return fetch;
    }
    throw new Error("Fetch is unavailable. Install node-fetch or run on Node 18+.");
  }
}

function cleanText(input) {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function parseRowCells(rowHtml) {
  const cells = [...rowHtml.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)];
  return cells.map((match) => cleanText(match[1]));
}

function extractNumbers(text) {
  const matches = text.match(/\b([1-9]|[1-8]\d|90)\b/g) || [];
  return matches.map(Number);
}

function parseDrawsFromTable(html) {
  const tableMatch = html.match(/<table[\s\S]*?<\/table>/gi) || [];
  const draws = [];

  tableMatch.forEach((tableHtml) => {
    const rowMatches = [...tableHtml.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];

    rowMatches.forEach((rowMatch) => {
      const rowHtml = rowMatch[1];
      const cells = parseRowCells(rowHtml);
      if (!cells.length) return;

      const dateCell = cells.find((c) => /\b\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\b/.test(c));
      let numbers = [];

      for (const cellText of cells) {
        const cellNumbers = extractNumbers(cellText);
        if (cellNumbers.length >= 5) {
          numbers = cellNumbers.slice(0, 5);
          break;
        }
      }

      if (numbers.length < 5) {
        const rowText = cleanText(rowHtml);
        numbers = extractNumbers(rowText).slice(0, 5);
      }

      if (numbers.length < 5) return;

      const drawName =
        cells.find((cell) => {
          if (cell === dateCell) return false;
          const n = extractNumbers(cell);
          return n.length < 3 && /[A-Za-z]/.test(cell);
        }) || "NLA Draw";

      draws.push({
        drawName,
        date: dateCell || "Unknown Date",
        numbers
      });
    });
  });

  const unique = [];
  const seen = new Set();

  draws.forEach((draw) => {
    const key = `${draw.drawName}|${draw.date}|${draw.numbers.join(",")}`;
    if (seen.has(key)) return;
    seen.add(key);
    unique.push(draw);
  });

  return unique;
}

exports.handler = async () => {
  try {
    const fetchFn = await resolveFetch();
    const response = await fetchFn("https://www.nla.com.gh/winning-numbers", {
      headers: {
        "User-Agent": "Mozilla/5.0 (Netlify Function) LotteryDataBot/1.0",
        Accept: "text/html,application/xhtml+xml"
      }
    });

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: `Source responded with ${response.status}` })
      };
    }

    const html = await response.text();
    const draws = parseDrawsFromTable(html);

    if (!draws.length) {
      return {
        statusCode: 502,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Could not parse winning numbers from source page." })
      };
    }

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300"
      },
      body: JSON.stringify({
        source: "https://www.nla.com.gh/winning-numbers",
        scrapedAt: new Date().toISOString(),
        draws
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: error.message || "Unexpected server error" })
    };
  }
};
