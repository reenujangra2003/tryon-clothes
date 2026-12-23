import TryOnHero from "@/components/TryOnHero";

export default function Home() {
  return (
    <main>
      <section
        style={{
          minHeight: "100vh",
          background: "#F6F3EE",
          display: "flex",
          // alignItems: "center",
          justifyContent:"space-evenly",
        }}
      >
        <TryOnHero
          cta={
            <a
              href="/shop"
              style={{ 
                display: "inline-block",
                borderRadius: 999,
                color: "#fff",
                fontSize: 13,
                textDecoration: "none",
              }}
            >
              Shop the collection
            </a>
          }
        />
      </section>
    </main>
  );
}