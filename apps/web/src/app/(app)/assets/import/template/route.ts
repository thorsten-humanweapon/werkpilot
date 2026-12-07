import { assetImportTemplate } from "@werkpilot/shared";

export function GET() {
  return new Response(assetImportTemplate(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="anlagen-import-vorlage.csv"',
    },
  });
}
