import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

const products = [
  'Studio Headphones',
  'Mechanical Keyboard',
  'Mirrorless Camera',
  'Portable Speaker',
  'Wireless Mouse',
  'USB Microphone',
  'Wireless Earbuds',
  'USB-C Hub',
  'Studio Display',
  'Drawing Tablet',
];
export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-layout">
      <div className="auth-side">
        <div className="wordmark">TeamProducts</div>
        <section className="w-full max-w-[360px]">
          <h1>{title}</h1>
          <p className="mt-2 mb-9 text-secondary wrap-anywhere">{subtitle}</p>
          {children}
        </section>
      </div>
      <div className="auth-preview" aria-hidden="true">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Created ↓</th>
              <th>Created by</th>
            </tr>
          </thead>
          <tbody>
            {products.map((name, index) => (
              <tr key={name}>
                <td>
                  <ChevronRight size={14} />
                  <span
                    className="preview-thumbnail"
                    style={{
                      backgroundPosition: `${((index % 4) * 100) / 3}% ${Math.floor(index / 4) * 50}%`,
                    }}
                  />
                  {name}
                </td>
                <td>{24 - index} Dec 2026</td>
                <td>John Smith</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
