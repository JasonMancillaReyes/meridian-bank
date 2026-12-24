package com.meridianbank.repository;

import com.meridianbank.entity.Transaction;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface TransactionRepository extends JpaRepository<Transaction, UUID> {

    @EntityGraph(attributePaths = {"sourceAccount", "sourceAccount.user", "destinationAccount"})
    Optional<Transaction> findByIdempotencyKey(String idempotencyKey);

    @EntityGraph(attributePaths = {"sourceAccount", "destinationAccount"})
    @Query("""
            SELECT t FROM Transaction t
            WHERE t.sourceAccount.id = :accountId
               OR t.destinationAccount.id = :accountId
            ORDER BY t.createdAt DESC
            """)
    Page<Transaction> findByAccountId(@Param("accountId") UUID accountId, Pageable pageable);
}
