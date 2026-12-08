import "server-only";
import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import QRCode from "qrcode";
import { assetQrUrl, brand } from "@werkpilot/shared";

/** Label size 100 × 50 mm (common for label printers); one label per page. */
const MM = 72 / 25.4;
export const LABEL_SIZE = { width: 100 * MM, height: 50 * MM };

const styles = StyleSheet.create({
  page: { flexDirection: "row", padding: 4 * MM, fontFamily: "Helvetica" },
  qr: { width: 42 * MM, height: 42 * MM },
  text: { flex: 1, paddingLeft: 4 * MM, justifyContent: "space-between" },
  name: { fontSize: 13, fontFamily: "Helvetica-Bold", lineHeight: 1.2 },
  number: { fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 2 * MM },
  hint: { fontSize: 7, color: "#5b6572" },
});

export type LabelAsset = { number: string; name: string; qr_token: string };

export async function QrLabelDocument({ assets, baseUrl }: { assets: LabelAsset[]; baseUrl: string }) {
  const codes = await Promise.all(
    assets.map((a) => QRCode.toDataURL(assetQrUrl(baseUrl, a.qr_token), { margin: 0, width: 600, errorCorrectionLevel: "M" })),
  );
  return (
    <Document title={assets.length === 1 ? `QR-Etikett ${assets[0]!.number}` : "QR-Etiketten"} author={brand.name}>
      {assets.map((a, i) => (
        <Page key={a.qr_token} size={LABEL_SIZE} style={styles.page}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf Image has no alt */}
          <Image src={codes[i]!} style={styles.qr} />
          <View style={styles.text}>
            <View>
              <Text style={styles.name}>{a.name}</Text>
              <Text style={styles.number}>{a.number}</Text>
            </View>
            <Text style={styles.hint}>Störung? QR-Code scannen und melden – ohne Login.</Text>
          </View>
        </Page>
      ))}
    </Document>
  );
}
