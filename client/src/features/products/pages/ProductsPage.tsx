export function ProductsPage() {
  return (
    <section className="flex-1 overflow-auto p-5 lg:p-8">
      <h1>Products</h1>
      <div className="mt-8 grid min-h-[300px] place-items-center rounded-[10px] border border-line text-neutral-500">
        <h2 className="font-semibold">No products yet</h2>
      </div>
    </section>
  );
}
