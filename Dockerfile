FROM php:8.4-apache
RUN docker-php-ext-install pdo_mysql && a2enmod rewrite && php -r 'exit(extension_loaded("curl") ? 0 : 1);'
COPY src/ /var/www/src/
COPY public/ /var/www/html/
COPY apache.conf /etc/apache2/conf-enabled/pellicule.conf

CMD ["sh", "-c", "php /var/www/src/migrate.php && exec apache2-foreground"]
