import Link from "next/link";

export default function LiteratureNotices() {
  return <main className="wrap app-shell"><div className="card" style={{ maxWidth: 820 }}><div className="eyebrow">Sources and acknowledgements</div><h1 style={{ fontSize: "2.5rem" }}>Literature source notices</h1><p>Scrypt retrieves scholarly metadata and abstracts from external indexes. A source record does not grant rights to reuse its full text. Full text is used only from the trusted Europe PMC endpoint when the record declares a reusable license. Uploaded project documents must be provided by someone with permission to use them.</p><p>NCBI resources are provided subject to NCBI policies. Scrypt does not imply NCBI endorsement. Abstracts and articles may have copyright or license restrictions.</p><p>Thank you to arXiv for use of its open access interoperability.</p><p><Link href="/">Return to Scrypt</Link></p></div></main>;
}
