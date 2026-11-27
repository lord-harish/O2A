import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { productService } from '@/services/product.service';
import { useToast } from '@/contexts/ToastContext';
import { productSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { FormSkeleton } from '@/components/ui/Skeleton';

type ProductFormValues = z.infer<typeof productSchema>;

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: () => productService.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      product_code: '',
      name: '',
      description: '',
      category: 'Snacks',
      pack_size_value: 200,
      pack_size_unit: 'g',
      selling_price: 50,
      gst_rate: 5,
      hsn_code: '',
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        product_code: existing.product_code,
        name: existing.name,
        description: existing.description ?? '',
        category: existing.category ?? '',
        pack_size_value: existing.pack_size_value ?? undefined,
        pack_size_unit: existing.pack_size_unit ?? 'g',
        selling_price: existing.selling_price,
        gst_rate: existing.gst_rate,
        hsn_code: existing.hsn_code ?? '',
      });
    }
  }, [existing, reset]);

  const packVal = watch('pack_size_value');
  const packUnit = watch('pack_size_unit');

  const mutation = useMutation({
    mutationFn: (values: ProductFormValues) => {
      const payload = {
        ...values,
        description: values.description || null,
        category: values.category || null,
        pack_size_value: values.pack_size_value ?? null,
        pack_size_unit: values.pack_size_unit || null,
        hsn_code: values.hsn_code || null,
      };
      return isEdit
        ? productService.update(id!, payload)
        : productService.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Product updated successfully' : 'Product created successfully');
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate('/products');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save product')),
  });

  if (isEdit && isLoading) {
    return <FormSkeleton />;
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title={isEdit ? 'Edit Product' : 'Add Product'}
        subtitle="Finished SKU pricing, pack size, HSN code, and GST rate"
        breadcrumbs={[
          { label: 'Inventory' },
          { label: 'Products', to: '/products' },
          { label: isEdit ? 'Edit' : 'New Product' },
        ]}
        backTo="/products"
      />

      <FormSection step={1} title="Product Specifications & Tax">
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Product Code *"
              placeholder="MUR-200"
              disabled={isEdit}
              error={errors.product_code?.message}
              {...register('product_code')}
            />
            <Input
              label="Category"
              placeholder="Snacks"
              error={errors.category?.message}
              {...register('category')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Product Name *"
                placeholder="Murukku"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <Input
              label="Pack Size Value"
              type="number"
              step="0.01"
              error={errors.pack_size_value?.message}
              {...register('pack_size_value')}
            />
            <Select
              label="Pack Size Unit"
              error={errors.pack_size_unit?.message}
              options={[
                { value: 'g', label: 'g (Grams)' },
                { value: 'kg', label: 'kg (Kilograms)' },
                { value: 'ml', label: 'ml (Millilitres)' },
                { value: 'L', label: 'L (Litres)' },
                { value: 'piece', label: 'piece' },
                { value: 'packet', label: 'packet' },
              ]}
              {...register('pack_size_unit')}
            />
            <div className="sm:col-span-2 text-xs text-slate-500">
              Pack Size Preview:{' '}
              <span className="font-semibold text-slate-800">
                {packVal && packUnit ? `${packVal} ${packUnit}` : 'Not set'}
              </span>
            </div>
            <Input
              label="Selling Price (₹) *"
              type="number"
              step="0.01"
              error={errors.selling_price?.message}
              {...register('selling_price')}
            />
            <Select
              label="GST Rate (%) *"
              error={errors.gst_rate?.message}
              options={[
                { value: '0', label: '0%' },
                { value: '5', label: '5%' },
                { value: '12', label: '12%' },
                { value: '18', label: '18%' },
                { value: '28', label: '28%' },
              ]}
              {...register('gst_rate')}
            />
            <Input
              label="HSN Code"
              placeholder="19059040"
              error={errors.hsn_code?.message}
              {...register('hsn_code')}
            />
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                rows={2}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                {...register('description')}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate('/products')}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
