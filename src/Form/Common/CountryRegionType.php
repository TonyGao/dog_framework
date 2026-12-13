<?php

namespace App\Form\Common;

use Symfony\Component\Form\AbstractType;
use Symfony\Component\Form\FormInterface;
use Symfony\Component\Form\FormView;
use Symfony\Component\OptionsResolver\OptionsResolver;

/**
 * 国家 → 地区/州省级联控件 / Country → region (ISO 3166-2) cascader.
 *
 * 两个联动下拉：国家/地区、地区/州省；值以 JSON 写入隐藏域。
 * Two linked selects; the selected pair is written to a hidden input as JSON.
 */
class CountryRegionType extends AbstractType
{
    public function buildView(FormView $view, FormInterface $form, array $options): void
    {
        $view->vars['countries'] = $options['countries'];
        $view->vars['regions_url'] = $options['regions_url'];
        $view->vars['cities_url'] = $options['cities_url'];
        $view->vars['country_placeholder'] = $options['country_placeholder'];
        $view->vars['region_placeholder'] = $options['region_placeholder'];
        $view->vars['city_placeholder'] = $options['city_placeholder'];
        $view->vars['profiles'] = $options['profiles'];
    }

    public function configureOptions(OptionsResolver $resolver): void
    {
        $resolver->setDefaults([
            'countries' => [],
            'regions_url' => '/api/i18n/regions',
            'cities_url' => '/api/i18n/cities',
            'country_placeholder' => 'formControl.countryRegionCountry',
            'region_placeholder' => 'formControl.countryRegionRegion',
            'city_placeholder' => 'formControl.countryRegionCity',
            'profiles' => [],
            'compound' => false,
        ]);
        $resolver->setAllowedTypes('countries', 'array');
        $resolver->setAllowedTypes('regions_url', 'string');
        $resolver->setAllowedTypes('cities_url', 'string');
        $resolver->setAllowedTypes('country_placeholder', 'string');
        $resolver->setAllowedTypes('region_placeholder', 'string');
        $resolver->setAllowedTypes('city_placeholder', 'string');
        $resolver->setAllowedTypes('profiles', 'array');
    }

    public function getBlockPrefix(): string
    {
        return 'country_region';
    }
}
