import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { customerService } from '@/services/customer.service';
import { useToast } from '@/contexts/ToastContext';
import { customerSchema } from '@/utils/validation';
import { getApiErrorMessage } from '@/utils/format';
import { Button } from '@/components/ui/Button';
import { FormSection } from '@/components/ui/FormSection';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { FormSkeleton } from '@/components/ui/Skeleton';

type CustomerFormValues = z.infer<typeof customerSchema>;

export default function CustomerForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();

  const { data: existing, isLoading } = useQuery({
    queryKey: ['customer', id],
    queryFn: () => customerService.getById(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      customer_code: '',
      name: '',
      type: 'RETAILER',
      phone: '',
      email: '',
      address: '',
      city: '',
      state: '',
      pincode: '',
      gstin: '',
    },
  });

  useEffect(() => {
    if (existing) {
      reset({
        customer_code: existing.customer_code,
        name: existing.name,
        type: existing.type,
        phone: existing.phone ?? '',
        email: existing.email ?? '',
        address: existing.address ?? '',
        city: existing.city ?? '',
        state: existing.state ?? '',
        pincode: existing.pincode ?? '',
        gstin: existing.gstin ?? '',
      });
    }
  }, [existing, reset]);

  const mutation = useMutation({
    mutationFn: (values: CustomerFormValues) => {
      const payload = {
        ...values,
        phone: values.phone || null,
        email: values.email || null,
        address: values.address || null,
        city: values.city || null,
        state: values.state || null,
        pincode: values.pincode || null,
        gstin: values.gstin ? values.gstin.toUpperCase() : null,
      };
      return isEdit
        ? customerService.update(id!, payload)
        : customerService.create(payload);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Customer updated successfully' : 'Customer created successfully');
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      navigate('/customers');
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to save customer')),
  });

  if (isEdit && isLoading) {
    return <FormSkeleton />;
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <PageHeader
        title={isEdit ? 'Edit Customer' : 'Add Customer'}
        subtitle="Customer contact, address, and GST registration details"
        breadcrumbs={[
          { label: 'Sales' },
          { label: 'Customers', to: '/customers' },
          { label: isEdit ? 'Edit' : 'New Customer' },
        ]}
        backTo="/customers"
      />

      <FormSection step={1} title="Customer Profile & GST Details">
        <form onSubmit={handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Customer Code *"
              placeholder="CUS-005"
              disabled={isEdit}
              error={errors.customer_code?.message}
              {...register('customer_code')}
            />
            <Select
              label="Customer Type *"
              error={errors.type?.message}
              options={[
                { value: 'RETAILER', label: 'Retailer' },
                { value: 'DISTRIBUTOR', label: 'Distributor' },
              ]}
              {...register('type')}
            />
            <div className="sm:col-span-2">
              <Input
                label="Customer Name *"
                placeholder="Retailer / Distributor Name"
                error={errors.name?.message}
                {...register('name')}
              />
            </div>
            <Input
              label="Phone"
              placeholder="9444111005"
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              label="Email"
              type="email"
              placeholder="contact@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Address
              </label>
              <textarea
                rows={2}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                {...register('address')}
              />
            </div>
            <Input label="City" placeholder="Chennai" error={errors.city?.message} {...register('city')} />
            <Input label="State" placeholder="Tamil Nadu" error={errors.state?.message} {...register('state')} />
            <Input label="Pincode" placeholder="600001" error={errors.pincode?.message} {...register('pincode')} />
            <Input
              label="GSTIN"
              placeholder="33AABCU9603R1ZP"
              error={errors.gstin?.message}
              {...register('gstin')}
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate('/customers')}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {isEdit ? 'Save Changes' : 'Create Customer'}
            </Button>
          </div>
        </form>
      </FormSection>
    </div>
  );
}
